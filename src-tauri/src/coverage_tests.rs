use super::*;
use crate::slime::CHUNK_BLOCKS;

/// Counts covered blocks of one chunk directly from the definition.
fn brute_force_blocks(
    coverage: &Coverage,
    offset_x: i32,
    offset_z: i32,
    chunk_dx: i32,
    chunk_dz: i32,
) -> u16 {
    let mut blocks = 0;
    for block_x in 0..CHUNK_SIZE {
        for block_z in 0..CHUNK_SIZE {
            let dx = chunk_dx * CHUNK_SIZE + block_x - offset_x;
            let dz = chunk_dz * CHUNK_SIZE + block_z - offset_z;
            if coverage.covers(dx, dz) {
                blocks += 1;
            }
        }
    }
    blocks
}

#[test]
fn rejects_zero_outer_radius_and_inverted_rings() {
    let code = |result: AppResult<Coverage>| result.map_err(|error| error.code);

    assert_eq!(code(Coverage::new(0, 0)), Err(ErrorCode::CoverageInvalid));
    assert_eq!(code(Coverage::new(5, 4)), Err(ErrorCode::CoverageInvalid));
    assert_eq!(
        code(Coverage::new(0, MAX_OUTER_RADIUS + 1)),
        Err(ErrorCode::CoverageTooLarge)
    );
    assert!(Coverage::new(0, MAX_OUTER_RADIUS).is_ok());
    assert!(Coverage::new(4, 4).is_ok());
}

#[test]
fn inner_radius_zero_is_a_circle_that_includes_the_center() -> AppResult<()> {
    let circle = Coverage::new(0, 1)?;

    assert!(circle.covers(0, 0));
    assert!(circle.covers(1, 0));
    assert!(circle.covers(0, -1));
    assert!(!circle.covers(1, 1));
    assert_eq!(circle.block_count(), 5);
    assert_eq!(Coverage::new(0, 2)?.block_count(), 13);
    assert_eq!(Coverage::new(0, 3)?.block_count(), 29);
    Ok(())
}

#[test]
fn ring_excludes_positions_closer_than_the_inner_radius() -> AppResult<()> {
    let ring = Coverage::new(1, 1)?;

    assert!(!ring.covers(0, 0));
    assert!(ring.covers(1, 0));
    assert!(ring.covers(-1, 0));
    assert!(!ring.covers(1, 1));
    assert_eq!(ring.block_count(), 4);

    // Radius 3 covers 29 positions; the 9 positions with `d < 2` are excluded.
    let wide = Coverage::new(2, 3)?;
    assert!(!wide.covers(1, 1));
    assert!(wide.covers(2, 0));
    assert_eq!(wide.block_count(), 29 - 9);
    Ok(())
}

#[test]
fn chunk_reach_covers_the_farthest_block_from_any_in_chunk_offset() -> AppResult<()> {
    assert_eq!(Coverage::new(0, 1)?.chunk_reach(), 1);
    assert_eq!(Coverage::new(0, 16)?.chunk_reach(), 1);
    assert_eq!(Coverage::new(0, 17)?.chunk_reach(), 2);
    assert_eq!(Coverage::new(0, 128)?.chunk_reach(), 8);
    assert_eq!(Coverage::new(0, 129)?.chunk_reach(), 9);

    // With the center at the chunk edge the ring reaches `reach` chunks away
    // on one side and no further on the other.
    let far = Coverage::new(0, 17)?;
    let kernel = CoverageKernel::build(&far, 15, 0);
    assert_eq!(kernel.reach(), 2);
    assert!(kernel.blocks(2, 0) > 0);
    assert_eq!(kernel.blocks(-2, 0), 0);
    Ok(())
}

#[test]
fn kernel_counts_match_the_definition_for_every_offset() -> AppResult<()> {
    for (inner, outer) in [(0, 1), (0, 20), (5, 20), (24, 40), (33, 33)] {
        let coverage = Coverage::new(inner, outer)?;
        for offset_z in 0..CHUNK_SIZE {
            for offset_x in 0..CHUNK_SIZE {
                let kernel = CoverageKernel::build(&coverage, offset_x, offset_z);
                let reach = kernel.reach();
                let mut total = 0_u32;

                for chunk_dz in -reach..=reach {
                    for chunk_dx in -reach..=reach {
                        let expected =
                            brute_force_blocks(&coverage, offset_x, offset_z, chunk_dx, chunk_dz);
                        assert_eq!(
                            kernel.blocks(chunk_dx, chunk_dz),
                            expected,
                            "ring ({inner}, {outer}) offset ({offset_x}, {offset_z}) chunk ({chunk_dx}, {chunk_dz})"
                        );
                        total += u32::from(expected);
                    }
                }

                assert_eq!(total, coverage.block_count());
                assert_eq!(
                    kernel
                        .entries()
                        .iter()
                        .map(|entry| u32::from(entry.blocks))
                        .sum::<u32>(),
                    coverage.block_count()
                );
                assert!(
                    kernel
                        .entries()
                        .iter()
                        .all(|entry| entry.blocks >= 1 && entry.blocks <= CHUNK_BLOCKS)
                );
            }
        }
    }
    Ok(())
}

#[test]
fn kernel_entries_are_row_major_and_within_reach() -> AppResult<()> {
    let kernel = CoverageKernel::build(&Coverage::new(0, 40)?, 3, 9);
    let reach = kernel.reach();

    let mut previous: Option<(i32, i32)> = None;
    for entry in kernel.entries() {
        assert!((-reach..=reach).contains(&entry.chunk_dx));
        assert!((-reach..=reach).contains(&entry.chunk_dz));
        assert_eq!(kernel.blocks(entry.chunk_dx, entry.chunk_dz), entry.blocks);
        if let Some((dx, dz)) = previous {
            assert!(
                (entry.chunk_dz, entry.chunk_dx) > (dz, dx),
                "entries must be row-major"
            );
        }
        previous = Some((entry.chunk_dx, entry.chunk_dz));
    }
    Ok(())
}

#[test]
fn kernels_are_indexed_by_in_chunk_offset() -> AppResult<()> {
    let coverage = Coverage::new(0, 12)?;
    let kernels = CoverageKernels::build(&coverage);

    for index in 0..CoverageKernels::COUNT {
        let (offset_x, offset_z) = CoverageKernels::offset(index);
        assert_eq!(CoverageKernels::index(offset_x, offset_z), index);
        assert_eq!(
            kernels.by_index(index),
            &CoverageKernel::build(&coverage, offset_x, offset_z)
        );
        assert_eq!(kernels.get(offset_x, offset_z), kernels.by_index(index));
    }

    // Negative block coordinates map to the same in-chunk offsets as `rem_euclid`.
    assert_eq!(kernels.get(-1, -16), kernels.get(15, 0));
    assert_eq!(
        kernels.entry_count(),
        (0..CoverageKernels::COUNT)
            .map(|index| kernels.by_index(index).entries().len() as u64)
            .sum::<u64>()
    );
    Ok(())
}
