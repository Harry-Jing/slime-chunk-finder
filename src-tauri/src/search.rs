//! Exhaustive search for the center position whose coverage area contains the
//! most slime chunk block positions.
//!
//! The score of a center is the number of covered block positions that lie in
//! slime chunks. Because chunks are 16×16 blocks, a center's score depends
//! only on its chunk and on its in-chunk offset, so the search runs one pass
//! per in-chunk offset: every slime chunk scatters the covered-block counts of
//! that offset's [`CoverageKernel`] onto the center chunks it can serve. This
//! is exact, needs no per-position geometry, and parallelizes over offsets.

use crate::coverage::{Coverage, CoverageKernel, CoverageKernels};
use crate::error::{AppError, AppResult, ErrorCode};
use crate::slime::{CHUNK_BLOCKS, CHUNK_SIZE, SlimeGrid, block_to_chunk, is_slime_chunk};
use rayon::prelude::*;
use serde::Serialize;

/// Minecraft's world border in blocks; coordinates beyond it are rejected.
pub const MAX_COORDINATE: i32 = 30_000_000;
/// Longest accepted region side in blocks (2048 chunks).
pub const MAX_REGION_SIDE: u32 = 32_768;
/// Largest accepted result count.
pub const MAX_RESULT_LIMIT: usize = 100;
/// Scatter operations one search may perform: about six seconds on a 2020s
/// laptop, enough for the largest region at the 128-block presets. Raising it
/// further needs cancellation and progress reporting first.
pub const MAX_SEARCH_WORK: u64 = 40_000_000_000;

/// Bits reserved for the in-chunk offset when a score is packed with it.
const OFFSET_BITS: u32 = 8;
const OFFSET_MASK: u32 = (1 << OFFSET_BITS) - 1;

/// Inclusive rectangle of candidate center positions, in block coordinates.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Region {
    min_x: i32,
    max_x: i32,
    min_z: i32,
    max_z: i32,
}

impl Region {
    pub fn new(min_x: i32, max_x: i32, min_z: i32, max_z: i32) -> AppResult<Self> {
        for coordinate in [min_x, max_x, min_z, max_z] {
            check_coordinate(coordinate)?;
        }
        if min_x > max_x || min_z > max_z {
            return Err(AppError::new(
                ErrorCode::RegionInvalid,
                "A region minimum must not exceed its maximum.",
            ));
        }
        let width = i64::from(max_x) - i64::from(min_x) + 1;
        let depth = i64::from(max_z) - i64::from(min_z) + 1;
        if width > i64::from(MAX_REGION_SIDE) || depth > i64::from(MAX_REGION_SIDE) {
            return Err(AppError::new(
                ErrorCode::RegionTooLarge,
                format!("Each region side must be at most {MAX_REGION_SIDE} blocks."),
            ));
        }

        Ok(Self {
            min_x,
            max_x,
            min_z,
            max_z,
        })
    }

    pub fn contains(&self, x: i32, z: i32) -> bool {
        (self.min_x..=self.max_x).contains(&x) && (self.min_z..=self.max_z).contains(&z)
    }

    /// Number of candidate center positions.
    pub fn position_count(&self) -> u64 {
        let width = u64::try_from(i64::from(self.max_x) - i64::from(self.min_x) + 1).unwrap_or(0);
        let depth = u64::try_from(i64::from(self.max_z) - i64::from(self.min_z) + 1).unwrap_or(0);
        width * depth
    }
}

/// Rejects coordinates beyond the world border.
pub fn check_coordinate(value: i32) -> AppResult<()> {
    if !(-MAX_COORDINATE..=MAX_COORDINATE).contains(&value) {
        return Err(AppError::new(
            ErrorCode::CoordinateOutOfBounds,
            format!("Coordinates must stay within ±{MAX_COORDINATE} blocks."),
        ));
    }
    Ok(())
}

/// One ranked center position.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    pub x: i32,
    pub z: i32,
    /// Covered block positions that lie in slime chunks.
    pub covered_blocks: u32,
    /// Slime chunks whose 256 positions are all covered.
    pub full_chunks: u32,
    /// Slime chunks with some but not all positions covered.
    pub partial_chunks: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SearchOutcome {
    /// Best positions first; positions closer than the outer radius to a
    /// better result are omitted because they describe the same site.
    pub results: Vec<SearchResult>,
    pub positions_evaluated: u64,
}

pub fn search(
    seed: i64,
    region: &Region,
    coverage: &Coverage,
    limit: usize,
) -> AppResult<SearchOutcome> {
    search_with_budget(seed, region, coverage, limit, MAX_SEARCH_WORK)
}

pub(crate) fn search_with_budget(
    seed: i64,
    region: &Region,
    coverage: &Coverage,
    limit: usize,
    max_work: u64,
) -> AppResult<SearchOutcome> {
    if limit == 0 || limit > MAX_RESULT_LIMIT {
        return Err(AppError::new(
            ErrorCode::LimitInvalid,
            format!("The result limit must be between 1 and {MAX_RESULT_LIMIT}."),
        ));
    }

    let kernels = CoverageKernels::build(coverage);
    let reach = coverage.chunk_reach();
    let centers = ChunkRect::covering(region);
    let grid = SlimeGrid::compute(
        seed,
        (centers.min_x - reach)..=(centers.max_x() + reach),
        (centers.min_z - reach)..=(centers.max_z() + reach),
    );

    let work = grid.slime_chunks().len() as u64 * kernels.entry_count();
    if work > max_work {
        return Err(AppError::new(
            ErrorCode::SearchTooLarge,
            "The region and coverage are too large to search at once. Reduce the region or the outer radius.",
        ));
    }

    let best = best_offsets(&grid, &kernels, &centers, region);
    let candidates = collect_candidates(&best, &centers);
    let kept = suppress_nearby(candidates, coverage.outer_radius(), limit);
    let results = kept
        .iter()
        .map(|candidate| describe(&grid, &kernels, candidate))
        .collect();

    Ok(SearchOutcome {
        results,
        positions_evaluated: region.position_count(),
    })
}

/// Rectangle of center chunks with row-major indexing.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct ChunkRect {
    min_x: i32,
    min_z: i32,
    width: usize,
    height: usize,
}

impl ChunkRect {
    fn covering(region: &Region) -> Self {
        let min_x = block_to_chunk(region.min_x);
        let min_z = block_to_chunk(region.min_z);
        let width = usize::try_from(block_to_chunk(region.max_x) - min_x + 1).unwrap_or(0);
        let height = usize::try_from(block_to_chunk(region.max_z) - min_z + 1).unwrap_or(0);
        Self {
            min_x,
            min_z,
            width,
            height,
        }
    }

    fn max_x(&self) -> i32 {
        self.min_x + i32::try_from(self.width).unwrap_or(0) - 1
    }

    fn max_z(&self) -> i32 {
        self.min_z + i32::try_from(self.height).unwrap_or(0) - 1
    }

    fn len(&self) -> usize {
        self.width * self.height
    }

    fn index(&self, chunk_x: i32, chunk_z: i32) -> Option<usize> {
        let column = usize::try_from(i64::from(chunk_x) - i64::from(self.min_x)).ok()?;
        let row = usize::try_from(i64::from(chunk_z) - i64::from(self.min_z)).ok()?;
        (column < self.width && row < self.height).then_some(row * self.width + column)
    }

    fn chunk_at(&self, index: usize) -> (i32, i32) {
        let column = i32::try_from(index % self.width).unwrap_or(0);
        let row = i32::try_from(index / self.width).unwrap_or(0);
        (self.min_x + column, self.min_z + row)
    }
}

/// Per-thread state for the offset passes: a scratch plane for one offset's
/// scores and the running best packed score per center chunk.
struct OffsetPass {
    scratch: Vec<u32>,
    best: Vec<u32>,
}

/// For every center chunk, the highest score over all in-chunk offsets whose
/// position lies in the region, packed as `score << 8 | offset_index`.
fn best_offsets(
    grid: &SlimeGrid,
    kernels: &CoverageKernels,
    centers: &ChunkRect,
    region: &Region,
) -> Vec<u32> {
    let len = centers.len();

    (0..CoverageKernels::COUNT)
        .into_par_iter()
        // Bound the number of scratch planes alive at once.
        .with_min_len(32)
        .fold(
            || OffsetPass {
                scratch: vec![0; len],
                best: vec![0; len],
            },
            |mut pass, offset_index| {
                let kernel = kernels.by_index(offset_index);
                let (offset_x, offset_z) = CoverageKernels::offset(offset_index);

                pass.scratch.fill(0);
                for &(slime_x, slime_z) in grid.slime_chunks() {
                    for entry in kernel.entries() {
                        let center_x = slime_x - entry.chunk_dx;
                        let center_z = slime_z - entry.chunk_dz;
                        if let Some(score) = centers
                            .index(center_x, center_z)
                            .and_then(|index| pass.scratch.get_mut(index))
                        {
                            *score += u32::from(entry.blocks);
                        }
                    }
                }

                for (index, (&score, best)) in
                    pass.scratch.iter().zip(pass.best.iter_mut()).enumerate()
                {
                    if score == 0 {
                        continue;
                    }
                    let (chunk_x, chunk_z) = centers.chunk_at(index);
                    if !region.contains(
                        chunk_x * CHUNK_SIZE + offset_x,
                        chunk_z * CHUNK_SIZE + offset_z,
                    ) {
                        continue;
                    }
                    let packed = (score << OFFSET_BITS) | u32::try_from(offset_index).unwrap_or(0);
                    *best = (*best).max(packed);
                }

                pass
            },
        )
        .map(|pass| pass.best)
        .reduce(
            || vec![0; len],
            |mut left, right| {
                for (best, other) in left.iter_mut().zip(right) {
                    *best = (*best).max(other);
                }
                left
            },
        )
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Candidate {
    score: u32,
    x: i32,
    z: i32,
}

/// Unpacks the best position of every center chunk, best score first with a
/// deterministic coordinate tie-break.
fn collect_candidates(best: &[u32], centers: &ChunkRect) -> Vec<Candidate> {
    let mut candidates: Vec<Candidate> = best
        .iter()
        .enumerate()
        .filter(|&(_, &packed)| packed != 0)
        .map(|(index, &packed)| {
            let (chunk_x, chunk_z) = centers.chunk_at(index);
            let (offset_x, offset_z) =
                CoverageKernels::offset(usize::try_from(packed & OFFSET_MASK).unwrap_or(0));
            Candidate {
                score: packed >> OFFSET_BITS,
                x: chunk_x * CHUNK_SIZE + offset_x,
                z: chunk_z * CHUNK_SIZE + offset_z,
            }
        })
        .collect();

    candidates.par_sort_unstable_by(|left, right| {
        right
            .score
            .cmp(&left.score)
            .then_with(|| left.x.cmp(&right.x))
            .then_with(|| left.z.cmp(&right.z))
    });

    candidates
}

/// Keeps the best candidates that are at least `min_separation` blocks apart.
/// Closer positions share most of their slime chunks and would crowd out
/// genuinely different sites.
fn suppress_nearby(
    candidates: Vec<Candidate>,
    min_separation: u32,
    limit: usize,
) -> Vec<Candidate> {
    let min_distance_squared = i64::from(min_separation).pow(2);
    let mut kept: Vec<Candidate> = Vec::with_capacity(limit);

    for candidate in candidates {
        if kept.len() >= limit {
            break;
        }
        let separated = kept.iter().all(|other| {
            let dx = i64::from(other.x) - i64::from(candidate.x);
            let dz = i64::from(other.z) - i64::from(candidate.z);
            dx * dx + dz * dz >= min_distance_squared
        });
        if separated {
            kept.push(candidate);
        }
    }

    kept
}

fn describe(grid: &SlimeGrid, kernels: &CoverageKernels, candidate: &Candidate) -> SearchResult {
    let kernel = kernels.get(candidate.x, candidate.z);
    let chunk_x = block_to_chunk(candidate.x);
    let chunk_z = block_to_chunk(candidate.z);
    let mut full_chunks = 0;
    let mut partial_chunks = 0;

    for entry in kernel.entries() {
        if !grid.is_slime(chunk_x + entry.chunk_dx, chunk_z + entry.chunk_dz) {
            continue;
        }
        if entry.blocks == CHUNK_BLOCKS {
            full_chunks += 1;
        } else {
            partial_chunks += 1;
        }
    }

    SearchResult {
        x: candidate.x,
        z: candidate.z,
        covered_blocks: candidate.score,
        full_chunks,
        partial_chunks,
    }
}

/// Chunk-level view of the coverage around one center, for the chunk map.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChunkMap {
    pub center_x: i32,
    pub center_z: i32,
    /// Chunk coordinates of the first cell (top-left, lowest `x` and `z`).
    pub origin_chunk_x: i32,
    pub origin_chunk_z: i32,
    /// Cells per row; rows are indexed by chunk `z`.
    pub width: u32,
    pub height: u32,
    /// Row-major cells, `width * height` entries.
    pub cells: Vec<ChunkCell>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChunkCell {
    pub slime: bool,
    /// Covered block positions in this chunk, `0..=256`, regardless of `slime`.
    pub covered_blocks: u16,
}

pub fn chunk_map(
    seed: i64,
    center_x: i32,
    center_z: i32,
    coverage: &Coverage,
) -> AppResult<ChunkMap> {
    check_coordinate(center_x)?;
    check_coordinate(center_z)?;

    let kernel = CoverageKernel::build(coverage, center_x, center_z);
    let reach = kernel.reach();
    let chunk_x = block_to_chunk(center_x);
    let chunk_z = block_to_chunk(center_z);
    let side = u32::try_from(2 * reach + 1).unwrap_or(1);

    let mut cells = Vec::with_capacity(usize::try_from(side * side).unwrap_or(0));
    for chunk_dz in -reach..=reach {
        for chunk_dx in -reach..=reach {
            cells.push(ChunkCell {
                slime: is_slime_chunk(seed, chunk_x + chunk_dx, chunk_z + chunk_dz),
                covered_blocks: kernel.blocks(chunk_dx, chunk_dz),
            });
        }
    }

    Ok(ChunkMap {
        center_x,
        center_z,
        origin_chunk_x: chunk_x - reach,
        origin_chunk_z: chunk_z - reach,
        width: side,
        height: side,
        cells,
    })
}

#[cfg(test)]
#[path = "search_tests.rs"]
mod tests;
