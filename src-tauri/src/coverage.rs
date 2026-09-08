//! Circular or ring-shaped coverage area measured in block positions.
//!
//! Coverage is a single-layer, two-dimensional model: it counts block
//! positions `(x, z)` on one horizontal plane and says nothing about spawn
//! rates or farm output.

use crate::error::{AppError, AppResult, ErrorCode};
use crate::slime::{CHUNK_SIZE, block_to_chunk};
use rayon::prelude::*;

/// Largest accepted outer radius in blocks. Keeps kernels small and every
/// score below 2^24 so `search` can pack scores with their offsets.
pub const MAX_OUTER_RADIUS: u32 = 512;

/// Ring between `inner_radius` and `outer_radius` around a center; an inner
/// radius of zero is a full circle.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Coverage {
    inner_radius: u32,
    outer_radius: u32,
}

impl Coverage {
    pub fn new(inner_radius: u32, outer_radius: u32) -> AppResult<Self> {
        if outer_radius == 0 || inner_radius > outer_radius {
            return Err(AppError::new(
                ErrorCode::CoverageInvalid,
                "The outer radius must be at least 1 and not smaller than the inner radius.",
            ));
        }
        if outer_radius > MAX_OUTER_RADIUS {
            return Err(AppError::new(
                ErrorCode::CoverageTooLarge,
                format!("The outer radius must be at most {MAX_OUTER_RADIUS} blocks."),
            ));
        }

        Ok(Self {
            inner_radius,
            outer_radius,
        })
    }

    pub fn inner_radius(&self) -> u32 {
        self.inner_radius
    }

    pub fn outer_radius(&self) -> u32 {
        self.outer_radius
    }

    /// Whether the block position at offset `(dx, dz)` from the center is
    /// covered: its distance `d` satisfies `inner <= d <= outer`.
    pub fn covers(&self, dx: i32, dz: i32) -> bool {
        let distance_squared = i64::from(dx).pow(2) + i64::from(dz).pow(2);
        distance_squared >= i64::from(self.inner_radius).pow(2)
            && distance_squared <= i64::from(self.outer_radius).pow(2)
    }

    /// Number of covered block positions, the theoretical maximum score.
    pub fn block_count(&self) -> u32 {
        let radius = self.outer_radius_i32();
        (-radius..=radius)
            .map(|dx| (-radius..=radius).filter(|&dz| self.covers(dx, dz)).count())
            .sum::<usize>()
            .try_into()
            .unwrap_or(u32::MAX)
    }

    /// Chunk offsets in each direction that can contain covered blocks for any
    /// in-chunk center offset.
    pub fn chunk_reach(&self) -> i32 {
        let chunk_size = u32::try_from(CHUNK_SIZE).unwrap_or(16);
        i32::try_from(self.outer_radius.div_ceil(chunk_size)).unwrap_or(i32::MAX)
    }

    fn outer_radius_i32(&self) -> i32 {
        i32::try_from(self.outer_radius).unwrap_or(i32::MAX)
    }
}

/// A covered chunk relative to the center chunk.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct KernelEntry {
    pub chunk_dx: i32,
    pub chunk_dz: i32,
    /// Covered block positions inside that chunk, `1..=256`.
    pub blocks: u16,
}

/// Covered block positions per chunk offset for one in-chunk center offset.
///
/// A center at block `(chunk_x * 16 + offset_x, chunk_z * 16 + offset_z)`
/// covers `blocks(dx, dz)` positions of chunk `(chunk_x + dx, chunk_z + dz)`.
/// Edge chunks therefore count exactly the positions the ring reaches.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CoverageKernel {
    reach: i32,
    side: usize,
    counts: Vec<u16>,
    entries: Vec<KernelEntry>,
}

impl CoverageKernel {
    /// Builds the kernel for a center at in-chunk offset `(offset_x, offset_z)`;
    /// offsets outside `0..16` are reduced into the chunk.
    pub fn build(coverage: &Coverage, offset_x: i32, offset_z: i32) -> Self {
        let offset_x = offset_x.rem_euclid(CHUNK_SIZE);
        let offset_z = offset_z.rem_euclid(CHUNK_SIZE);
        let reach = coverage.chunk_reach();
        let side = usize::try_from(2 * reach + 1).unwrap_or(1);
        let mut counts = vec![0_u16; side * side];
        let radius = coverage.outer_radius_i32();

        for dx in -radius..=radius {
            for dz in -radius..=radius {
                if !coverage.covers(dx, dz) {
                    continue;
                }
                let column = block_to_chunk(offset_x + dx) + reach;
                let row = block_to_chunk(offset_z + dz) + reach;
                if let Some(count) =
                    to_index(column, row, side).and_then(|index| counts.get_mut(index))
                {
                    *count += 1;
                }
            }
        }

        let entries = counts
            .iter()
            .enumerate()
            .filter(|&(_, &blocks)| blocks > 0)
            .map(|(index, &blocks)| KernelEntry {
                chunk_dx: i32::try_from(index % side).unwrap_or(0) - reach,
                chunk_dz: i32::try_from(index / side).unwrap_or(0) - reach,
                blocks,
            })
            .collect();

        Self {
            reach,
            side,
            counts,
            entries,
        }
    }

    /// Covered block positions in the chunk at offset `(chunk_dx, chunk_dz)`
    /// from the center chunk; zero outside the reach.
    pub fn blocks(&self, chunk_dx: i32, chunk_dz: i32) -> u16 {
        to_index(chunk_dx + self.reach, chunk_dz + self.reach, self.side)
            .and_then(|index| self.counts.get(index))
            .copied()
            .unwrap_or(0)
    }

    /// Chunks with at least one covered block position, row-major.
    pub fn entries(&self) -> &[KernelEntry] {
        &self.entries
    }

    pub fn reach(&self) -> i32 {
        self.reach
    }
}

/// The kernels for all 256 in-chunk center offsets.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CoverageKernels {
    kernels: Vec<CoverageKernel>,
    entry_count: u64,
}

impl CoverageKernels {
    /// Number of distinct in-chunk offsets.
    pub const COUNT: usize = 256;

    pub fn build(coverage: &Coverage) -> Self {
        let kernels: Vec<CoverageKernel> = (0..Self::COUNT)
            .into_par_iter()
            .map(|index| {
                let (offset_x, offset_z) = Self::offset(index);
                CoverageKernel::build(coverage, offset_x, offset_z)
            })
            .collect();
        let entry_count = kernels
            .iter()
            .map(|kernel| kernel.entries().len() as u64)
            .sum();

        Self {
            kernels,
            entry_count,
        }
    }

    /// In-chunk offset `(offset_x, offset_z)` for a kernel index.
    pub fn offset(index: usize) -> (i32, i32) {
        let index = index % Self::COUNT;
        (
            i32::try_from(index % 16).unwrap_or(0),
            i32::try_from(index / 16).unwrap_or(0),
        )
    }

    /// Kernel index for an in-chunk offset; offsets are reduced into the chunk.
    pub fn index(offset_x: i32, offset_z: i32) -> usize {
        usize::try_from(
            offset_z.rem_euclid(CHUNK_SIZE) * CHUNK_SIZE + offset_x.rem_euclid(CHUNK_SIZE),
        )
        .unwrap_or(0)
    }

    pub fn get(&self, offset_x: i32, offset_z: i32) -> &CoverageKernel {
        self.by_index(Self::index(offset_x, offset_z))
    }

    pub fn by_index(&self, index: usize) -> &CoverageKernel {
        // Kernels exist for every index below `COUNT`; wrap to stay panic-free.
        &self.kernels[index % Self::COUNT]
    }

    /// Total kernel entries over all offsets, the scatter work per slime chunk.
    pub fn entry_count(&self) -> u64 {
        self.entry_count
    }
}

fn to_index(column: i32, row: i32, side: usize) -> Option<usize> {
    let column = usize::try_from(column).ok()?;
    let row = usize::try_from(row).ok()?;
    (column < side && row < side).then_some(row * side + column)
}

#[cfg(test)]
#[path = "coverage_tests.rs"]
mod tests;
