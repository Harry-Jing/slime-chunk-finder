use super::*;
use std::collections::HashMap;

/// Scores one center straight from the definition: walk every covered block
/// position and look up the chunk it falls in.
fn naive_result(seed: i64, x: i32, z: i32, coverage: &Coverage) -> SearchResult {
    let radius = i32::try_from(coverage.outer_radius()).unwrap_or(0);
    let mut per_chunk: HashMap<(i32, i32), u16> = HashMap::new();

    for dx in -radius..=radius {
        for dz in -radius..=radius {
            if coverage.covers(dx, dz) {
                let chunk = (block_to_chunk(x + dx), block_to_chunk(z + dz));
                *per_chunk.entry(chunk).or_default() += 1;
            }
        }
    }

    let mut result = SearchResult {
        x,
        z,
        covered_blocks: 0,
        full_chunks: 0,
        partial_chunks: 0,
    };
    for ((chunk_x, chunk_z), blocks) in per_chunk {
        if !is_slime_chunk(seed, chunk_x, chunk_z) {
            continue;
        }
        result.covered_blocks += u32::from(blocks);
        if blocks == CHUNK_BLOCKS {
            result.full_chunks += 1;
        } else {
            result.partial_chunks += 1;
        }
    }
    result
}

fn naive_maximum(seed: i64, region: &Region, coverage: &Coverage) -> u32 {
    let mut best = 0;
    for x in region.min_x..=region.max_x {
        for z in region.min_z..=region.max_z {
            best = best.max(naive_result(seed, x, z, coverage).covered_blocks);
        }
    }
    best
}

#[test]
fn region_validation_reports_specific_codes() {
    let code = |result: AppResult<Region>| result.map_err(|error| error.code);

    assert_eq!(
        code(Region::new(10, 9, 0, 0)),
        Err(ErrorCode::RegionInvalid)
    );
    assert_eq!(
        code(Region::new(0, 0, 10, 9)),
        Err(ErrorCode::RegionInvalid)
    );
    assert_eq!(
        code(Region::new(-MAX_COORDINATE - 1, 0, 0, 0)),
        Err(ErrorCode::CoordinateOutOfBounds)
    );
    assert_eq!(
        code(Region::new(0, 0, 0, MAX_COORDINATE + 1)),
        Err(ErrorCode::CoordinateOutOfBounds)
    );
    let side = i32::try_from(MAX_REGION_SIDE).unwrap_or(i32::MAX);
    assert_eq!(
        code(Region::new(0, side, 0, 0)),
        Err(ErrorCode::RegionTooLarge)
    );
    assert!(Region::new(0, side - 1, 0, side - 1).is_ok());
    assert!(Region::new(5, 5, -5, -5).is_ok());
}

#[test]
fn region_counts_positions_and_containment() -> AppResult<()> {
    let region = Region::new(-3, 4, 10, 11)?;

    assert_eq!(region.position_count(), 16);
    assert!(region.contains(-3, 10));
    assert!(region.contains(4, 11));
    assert!(!region.contains(5, 10));
    assert!(!region.contains(0, 9));
    Ok(())
}

#[test]
fn best_result_reaches_the_exhaustive_maximum() -> AppResult<()> {
    for (seed, inner, outer) in [
        (0, 0, 20),
        (42, 5, 20),
        (-8_823_893_289, 0, 33),
        (7, 12, 12),
    ] {
        let coverage = Coverage::new(inner, outer)?;
        let region = Region::new(-40, 40, -40, 40)?;
        let outcome = search(seed, &region, &coverage, 5)?;
        let best = outcome.results.first().map(|result| result.covered_blocks);

        assert_eq!(
            best,
            Some(naive_maximum(seed, &region, &coverage)),
            "seed {seed} ring ({inner}, {outer})"
        );
        assert_eq!(outcome.positions_evaluated, 81 * 81);
    }
    Ok(())
}

#[test]
fn every_result_matches_the_naive_definition() -> AppResult<()> {
    let seed = 123_456_789;
    let coverage = Coverage::new(4, 24)?;
    let region = Region::new(-100, 60, -37, 90)?;
    let outcome = search(seed, &region, &coverage, 20)?;

    assert!(!outcome.results.is_empty());
    for result in &outcome.results {
        assert!(
            region.contains(result.x, result.z),
            "result {result:?} outside region"
        );
        assert_eq!(*result, naive_result(seed, result.x, result.z, &coverage));
        assert!(result.covered_blocks <= coverage.block_count());
    }
    Ok(())
}

#[test]
fn results_are_sorted_and_separated_by_the_outer_radius() -> AppResult<()> {
    let coverage = Coverage::new(0, 16)?;
    let region = Region::new(-200, 200, -200, 200)?;
    let outcome = search(99, &region, &coverage, 50)?;
    let results = &outcome.results;

    assert!(results.len() > 10);
    for pair in results.windows(2) {
        assert!(pair[0].covered_blocks >= pair[1].covered_blocks);
    }
    for (index, first) in results.iter().enumerate() {
        for second in &results[index + 1..] {
            let dx = i64::from(first.x) - i64::from(second.x);
            let dz = i64::from(first.z) - i64::from(second.z);
            assert!(
                dx * dx + dz * dz >= 16 * 16,
                "{first:?} and {second:?} are too close"
            );
        }
    }
    Ok(())
}

#[test]
fn limit_caps_the_result_count_and_is_validated() -> AppResult<()> {
    let coverage = Coverage::new(0, 8)?;
    let region = Region::new(-100, 100, -100, 100)?;

    let outcome = search(1, &region, &coverage, 3)?;
    assert_eq!(outcome.results.len(), 3);

    let code = |limit| search(1, &region, &coverage, limit).map_err(|error| error.code);
    assert_eq!(code(0), Err(ErrorCode::LimitInvalid));
    assert_eq!(code(MAX_RESULT_LIMIT + 1), Err(ErrorCode::LimitInvalid));
    assert!(code(MAX_RESULT_LIMIT).is_ok());
    Ok(())
}

#[test]
fn a_region_without_slime_chunks_in_reach_yields_no_results() -> AppResult<()> {
    // Find a 4×4 block of non-slime chunks: a 2×2-chunk region plus reach 1.
    let seed = 0;
    let clear_origin = (-40..40)
        .flat_map(|chunk_x| (-40..40).map(move |chunk_z| (chunk_x, chunk_z)))
        .find(|&(chunk_x, chunk_z)| {
            (chunk_x - 1..=chunk_x + 2)
                .all(|x| (chunk_z - 1..=chunk_z + 2).all(|z| !is_slime_chunk(seed, x, z)))
        });
    let Some((chunk_x, chunk_z)) = clear_origin else {
        return Err(AppError::new(
            ErrorCode::Internal,
            "no clear 4×4 chunk block near the origin",
        ));
    };

    let region = Region::new(
        chunk_x * CHUNK_SIZE,
        (chunk_x + 2) * CHUNK_SIZE - 1,
        chunk_z * CHUNK_SIZE,
        (chunk_z + 2) * CHUNK_SIZE - 1,
    )?;
    let outcome = search(seed, &region, &Coverage::new(0, 16)?, 10)?;
    assert!(outcome.results.is_empty());
    Ok(())
}

#[test]
fn work_budget_rejects_searches_that_would_run_too_long() -> AppResult<()> {
    let region = Region::new(-100, 100, -100, 100)?;
    let result = search_with_budget(1, &region, &Coverage::new(0, 32)?, 5, 1_000);

    assert_eq!(
        result.map_err(|error| error.code),
        Err(ErrorCode::SearchTooLarge)
    );
    Ok(())
}

#[test]
fn chunk_map_reports_every_chunk_within_reach() -> AppResult<()> {
    let seed = 42;
    let coverage = Coverage::new(24, 128)?;
    let map = chunk_map(seed, -1_003, 517, &coverage)?;

    assert_eq!((map.width, map.height), (17, 17));
    assert_eq!(map.cells.len(), 17 * 17);
    assert_eq!(
        (map.origin_chunk_x, map.origin_chunk_z),
        (block_to_chunk(-1_003) - 8, block_to_chunk(517) - 8)
    );

    let mut covered_blocks = 0;
    let mut total_blocks = 0;
    for (index, cell) in map.cells.iter().enumerate() {
        let chunk_x = map.origin_chunk_x + i32::try_from(index % 17).unwrap_or(0);
        let chunk_z = map.origin_chunk_z + i32::try_from(index / 17).unwrap_or(0);
        assert_eq!(cell.slime, is_slime_chunk(seed, chunk_x, chunk_z));
        total_blocks += u32::from(cell.covered_blocks);
        if cell.slime {
            covered_blocks += u32::from(cell.covered_blocks);
        }
    }

    assert_eq!(total_blocks, coverage.block_count());
    assert_eq!(
        covered_blocks,
        naive_result(seed, -1_003, 517, &coverage).covered_blocks
    );
    Ok(())
}

#[test]
fn chunk_map_rejects_positions_beyond_the_world_border() -> AppResult<()> {
    let result = chunk_map(0, MAX_COORDINATE + 1, 0, &Coverage::new(0, 16)?);

    assert_eq!(
        result.map_err(|error| error.code),
        Err(ErrorCode::CoordinateOutOfBounds)
    );
    Ok(())
}
