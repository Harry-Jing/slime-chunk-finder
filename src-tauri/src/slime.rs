//! Minecraft Java Edition slime chunk rule and a precomputed chunk grid.

use crate::java_random::JavaRandom;
use rayon::prelude::*;
use std::ops::RangeInclusive;

/// Chunk side length in blocks.
pub const CHUNK_SIZE: i32 = 16;
/// Block positions in one chunk layer.
pub const CHUNK_BLOCKS: u16 = 256;

/// Whether the chunk at `(chunk_x, chunk_z)` is a slime chunk for `world_seed`.
///
/// Mirrors `WorldgenRandom.seedSlimeChunk`: the `x`/`z` products wrap as Java
/// `int`, the sum wraps as `long`, and the scrambler applies to the whole sum.
pub fn is_slime_chunk(world_seed: i64, chunk_x: i32, chunk_z: i32) -> bool {
    let x = chunk_x;
    let z = chunk_z;
    let seed = world_seed
        .wrapping_add(i64::from(x.wrapping_mul(x).wrapping_mul(0x4c_1906)))
        .wrapping_add(i64::from(x.wrapping_mul(0x5a_c0db)))
        .wrapping_add(i64::from(z.wrapping_mul(z)).wrapping_mul(0x43_07a7))
        .wrapping_add(i64::from(z.wrapping_mul(0x5_f24f)))
        ^ 0x3ad8_025f;

    JavaRandom::new(seed).next_int(10) == Some(0)
}

/// Chunk coordinate of the chunk containing block coordinate `block`.
pub fn block_to_chunk(block: i32) -> i32 {
    block.div_euclid(CHUNK_SIZE)
}

/// Slime chunk flags for an inclusive rectangle of chunks.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SlimeGrid {
    min_x: i32,
    min_z: i32,
    width: usize,
    height: usize,
    cells: Vec<bool>,
    slime_chunks: Vec<(i32, i32)>,
}

impl SlimeGrid {
    /// Evaluates every chunk in the rectangle. Empty ranges yield an empty grid.
    pub fn compute(
        world_seed: i64,
        chunk_x: RangeInclusive<i32>,
        chunk_z: RangeInclusive<i32>,
    ) -> Self {
        let min_x = *chunk_x.start();
        let min_z = *chunk_z.start();
        let width = span(&chunk_x);
        let height = span(&chunk_z);

        let cells: Vec<bool> = (0..height)
            .into_par_iter()
            .flat_map_iter(|row| {
                (0..width).map(move |column| {
                    is_slime_chunk(world_seed, offset(min_x, column), offset(min_z, row))
                })
            })
            .collect();

        let slime_chunks = cells
            .iter()
            .enumerate()
            .filter(|&(_, &slime)| slime)
            .map(|(index, _)| (offset(min_x, index % width), offset(min_z, index / width)))
            .collect();

        Self {
            min_x,
            min_z,
            width,
            height,
            cells,
            slime_chunks,
        }
    }

    /// Whether the chunk is a slime chunk; chunks outside the grid are `false`.
    pub fn is_slime(&self, chunk_x: i32, chunk_z: i32) -> bool {
        let column = usize::try_from(i64::from(chunk_x) - i64::from(self.min_x));
        let row = usize::try_from(i64::from(chunk_z) - i64::from(self.min_z));
        match (column, row) {
            (Ok(column), Ok(row)) if column < self.width && row < self.height => self
                .cells
                .get(row * self.width + column)
                .copied()
                .unwrap_or(false),
            _ => false,
        }
    }

    /// Coordinates of every slime chunk in the grid, row-major.
    pub fn slime_chunks(&self) -> &[(i32, i32)] {
        &self.slime_chunks
    }
}

fn span(range: &RangeInclusive<i32>) -> usize {
    usize::try_from(i64::from(*range.end()) - i64::from(*range.start()) + 1).unwrap_or(0)
}

fn offset(origin: i32, distance: usize) -> i32 {
    // Grids are bounded by the search limits, so the distance fits an `i32`.
    origin.wrapping_add(i32::try_from(distance).unwrap_or(i32::MAX))
}

#[cfg(test)]
#[path = "slime_tests.rs"]
mod tests;
