use super::*;
use serde_json::{Value, json};

fn request() -> SearchRequest {
    SearchRequest {
        seed: " slime ".to_owned(),
        region: RegionInput {
            min_x: -200,
            max_x: 200,
            min_z: -200,
            max_z: 200,
        },
        coverage: CoverageInput {
            inner_radius: 24,
            outer_radius: 64,
        },
        limit: 5,
    }
}

#[test]
fn search_resolves_text_seeds_and_reports_summary_fields() -> Result<(), AppError> {
    let response = run_search(&request())?;

    assert_eq!(response.seed.input, " slime ");
    assert_eq!(response.seed.source, SeedSource::Text);
    assert_eq!(
        response.seed.value,
        crate::java_random::string_hash_code("slime").to_string()
    );
    assert_eq!(response.coverage.inner_radius, 24);
    assert_eq!(response.coverage.outer_radius, 64);
    assert!(response.coverage.block_count > 0);
    assert!(!response.results.is_empty());
    assert!(response.results.len() <= 5);
    assert_eq!(response.stats.positions_evaluated, 401 * 401);
    Ok(())
}

#[test]
fn search_reports_validation_codes_from_the_domain() {
    let code = |request: SearchRequest| run_search(&request).map_err(|error| error.code);

    let mut empty_seed = request();
    empty_seed.seed = "  ".to_owned();
    assert_eq!(code(empty_seed), Err(ErrorCode::SeedEmpty));

    let mut inverted = request();
    inverted.region.max_x = -300;
    assert_eq!(code(inverted), Err(ErrorCode::RegionInvalid));

    let mut ring = request();
    ring.coverage.inner_radius = 100;
    assert_eq!(code(ring), Err(ErrorCode::CoverageInvalid));

    let mut limit = request();
    limit.limit = 0;
    assert_eq!(code(limit), Err(ErrorCode::LimitInvalid));
}

#[test]
fn payloads_use_camel_case_and_string_seed_values() -> Result<(), AppError> {
    let mut numeric = request();
    numeric.seed = "-9223372036854775808".to_owned();
    let response = run_search(&numeric)?;
    let json = serde_json::to_value(&response)
        .map_err(|error| AppError::new(ErrorCode::Internal, error.to_string()))?;

    assert_eq!(json["seed"]["value"], Value::from("-9223372036854775808"));
    assert_eq!(json["seed"]["source"], Value::from("numeric"));
    assert!(json["coverage"]["blockCount"].is_u64());
    assert!(json["stats"]["positionsEvaluated"].is_u64());
    assert!(json["stats"]["elapsedMs"].is_u64());
    if let Some(result) = json["results"]
        .as_array()
        .and_then(|results| results.first())
    {
        for key in ["x", "z", "coveredBlocks", "fullChunks", "partialChunks"] {
            assert!(result.get(key).is_some(), "missing {key}");
        }
    }
    Ok(())
}

#[test]
fn requests_deserialize_from_camel_case_json() -> Result<(), serde_json::Error> {
    let request: SearchRequest = serde_json::from_value(json!({
        "seed": "42",
        "region": { "minX": -1, "maxX": 1, "minZ": -2, "maxZ": 2 },
        "coverage": { "innerRadius": 0, "outerRadius": 16 },
        "limit": 3
    }))?;
    assert_eq!(request.region.min_z, -2);
    assert_eq!(request.coverage.outer_radius, 16);

    let request: ChunkMapRequest = serde_json::from_value(json!({
        "seed": "42",
        "center": { "x": 10, "z": -20 },
        "coverage": { "innerRadius": 24, "outerRadius": 128 }
    }))?;
    assert_eq!(request.center, PositionInput { x: 10, z: -20 });
    Ok(())
}

#[test]
fn chunk_map_uses_the_same_seed_resolution_as_search() -> Result<(), AppError> {
    let response = run_chunk_map(&ChunkMapRequest {
        seed: "史莱姆".to_owned(),
        center: PositionInput { x: 100, z: -100 },
        coverage: CoverageInput {
            inner_radius: 0,
            outer_radius: 128,
        },
    })?;

    assert_eq!(response.seed.source, SeedSource::Text);
    assert_eq!((response.map.width, response.map.height), (17, 17));
    assert_eq!((response.map.center_x, response.map.center_z), (100, -100));
    Ok(())
}

#[test]
fn errors_serialize_with_snake_case_codes() -> Result<(), serde_json::Error> {
    let error = AppError::new(ErrorCode::CoordinateOutOfBounds, "too far");
    let json = serde_json::to_value(error)?;

    assert_eq!(
        json,
        json!({ "code": "coordinate_out_of_bounds", "message": "too far" })
    );
    Ok(())
}
