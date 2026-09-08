use super::*;
use crate::test_support::java_reference;

#[test]
fn dense_grids_match_the_java_reference() -> Result<(), serde_json::Error> {
    for grid in java_reference()?.grids {
        assert_eq!(
            grid.rows.len(),
            usize::try_from(grid.max_z - grid.min_z + 1).unwrap_or(0)
        );

        for (row_index, row) in grid.rows.iter().enumerate() {
            let chunk_z = grid.min_z + i32::try_from(row_index).unwrap_or(i32::MAX);
            let expected: Vec<bool> = row.chars().map(|cell| cell == 'S').collect();
            let produced: Vec<bool> = (grid.min_x..=grid.max_x)
                .map(|chunk_x| is_slime_chunk(grid.seed, chunk_x, chunk_z))
                .collect();

            assert_eq!(produced, expected, "seed {} z {chunk_z}", grid.seed);
        }
    }

    Ok(())
}

#[test]
fn large_coordinates_match_the_java_reference_including_int_overflow()
-> Result<(), serde_json::Error> {
    let reference = java_reference()?;
    assert!(reference.cases.len() > 1_000);

    for case in reference.cases {
        assert_eq!(
            is_slime_chunk(case.seed, case.x, case.z),
            case.slime,
            "seed {} chunk ({}, {})",
            case.seed,
            case.x,
            case.z
        );
    }

    Ok(())
}

#[test]
fn roughly_one_chunk_in_ten_is_a_slime_chunk() {
    let grid = SlimeGrid::compute(20_260_907, -100..=99, -100..=99);
    let ratio = grid.slime_chunks().len() as f64 / (200.0 * 200.0);

    assert!((0.08..0.12).contains(&ratio), "ratio {ratio}");
}

#[test]
fn block_to_chunk_floors_negative_coordinates() {
    assert_eq!(block_to_chunk(0), 0);
    assert_eq!(block_to_chunk(15), 0);
    assert_eq!(block_to_chunk(16), 1);
    assert_eq!(block_to_chunk(-1), -1);
    assert_eq!(block_to_chunk(-16), -1);
    assert_eq!(block_to_chunk(-17), -2);
}

#[test]
fn grid_cells_and_slime_list_agree_with_the_rule() {
    let seed = 42;
    let grid = SlimeGrid::compute(seed, -5..=7, 3..=20);

    let mut listed = Vec::new();
    for chunk_z in 3..=20 {
        for chunk_x in -5..=7 {
            let expected = is_slime_chunk(seed, chunk_x, chunk_z);
            assert_eq!(
                grid.is_slime(chunk_x, chunk_z),
                expected,
                "chunk ({chunk_x}, {chunk_z})"
            );
            if expected {
                listed.push((chunk_x, chunk_z));
            }
        }
    }

    assert_eq!(grid.slime_chunks(), listed.as_slice());
}

#[test]
fn chunks_outside_the_grid_are_not_slime() {
    let grid = SlimeGrid::compute(0, 0..=3, 0..=3);

    assert!(!grid.is_slime(-1, 0));
    assert!(!grid.is_slime(4, 0));
    assert!(!grid.is_slime(0, -1));
    assert!(!grid.is_slime(0, 4));
    assert!(!grid.is_slime(i32::MIN, i32::MAX));
}

#[test]
fn empty_ranges_produce_an_empty_grid() {
    let (start, end) = (5, 4);
    let grid = SlimeGrid::compute(0, start..=end, 0..=3);

    assert!(grid.slime_chunks().is_empty());
    assert!(!grid.is_slime(5, 0));
    assert!(!grid.is_slime(4, 0));
}
