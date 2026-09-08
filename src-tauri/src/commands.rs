//! Tauri commands: the IPC surface of the app.
//!
//! Payloads use camelCase JSON and [`AppError`] is the only error type that
//! crosses the boundary. The command bodies are thin; `run_*` functions hold
//! the logic so tests can call it without a Tauri runtime.

use crate::coverage::Coverage;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::search::{self, ChunkMap, Region, SearchResult};
use crate::seed::{SeedSource, WorldSeed};
use serde::{Deserialize, Serialize};
use std::time::Instant;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegionInput {
    pub min_x: i32,
    pub max_x: i32,
    pub min_z: i32,
    pub max_z: i32,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CoverageInput {
    pub inner_radius: u32,
    pub outer_radius: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchRequest {
    /// Raw seed text; numeric or hashed like the game does.
    pub seed: String,
    pub region: RegionInput,
    pub coverage: CoverageInput,
    /// Maximum number of results, `1..=search::MAX_RESULT_LIMIT`.
    pub limit: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedSeed {
    pub input: String,
    /// Decimal text because JSON numbers lose precision beyond 2^53.
    pub value: String,
    pub source: SeedSource,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CoverageSummary {
    pub inner_radius: u32,
    pub outer_radius: u32,
    /// Covered block positions, the theoretical maximum score.
    pub block_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchStats {
    pub positions_evaluated: u64,
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResponse {
    pub seed: ResolvedSeed,
    pub coverage: CoverageSummary,
    pub results: Vec<SearchResult>,
    pub stats: SearchStats,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PositionInput {
    pub x: i32,
    pub z: i32,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChunkMapRequest {
    pub seed: String,
    pub center: PositionInput,
    pub coverage: CoverageInput,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChunkMapResponse {
    pub seed: ResolvedSeed,
    pub map: ChunkMap,
}

fn resolve_seed(input: &str) -> AppResult<(WorldSeed, ResolvedSeed)> {
    let seed = WorldSeed::parse(input)?;
    let resolved = ResolvedSeed {
        input: input.to_owned(),
        value: seed.value.to_string(),
        source: seed.source,
    };
    Ok((seed, resolved))
}

fn coverage_from(input: &CoverageInput) -> AppResult<Coverage> {
    Coverage::new(input.inner_radius, input.outer_radius)
}

pub fn run_search(request: &SearchRequest) -> AppResult<SearchResponse> {
    let started = Instant::now();
    let (seed, resolved) = resolve_seed(&request.seed)?;
    let region = Region::new(
        request.region.min_x,
        request.region.max_x,
        request.region.min_z,
        request.region.max_z,
    )?;
    let coverage = coverage_from(&request.coverage)?;

    let outcome = search::search(seed.value, &region, &coverage, request.limit)?;

    Ok(SearchResponse {
        seed: resolved,
        coverage: CoverageSummary {
            inner_radius: coverage.inner_radius(),
            outer_radius: coverage.outer_radius(),
            block_count: coverage.block_count(),
        },
        results: outcome.results,
        stats: SearchStats {
            positions_evaluated: outcome.positions_evaluated,
            elapsed_ms: u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX),
        },
    })
}

pub fn run_chunk_map(request: &ChunkMapRequest) -> AppResult<ChunkMapResponse> {
    let (seed, resolved) = resolve_seed(&request.seed)?;
    let coverage = coverage_from(&request.coverage)?;
    let map = search::chunk_map(seed.value, request.center.x, request.center.z, &coverage)?;

    Ok(ChunkMapResponse {
        seed: resolved,
        map,
    })
}

#[tauri::command]
pub async fn search_slime_chunks(request: SearchRequest) -> AppResult<SearchResponse> {
    // The search saturates every core; keep it off the async runtime workers.
    tauri::async_runtime::spawn_blocking(move || run_search(&request))
        .await
        .map_err(|error| {
            AppError::new(
                ErrorCode::Internal,
                format!("The search task failed: {error}"),
            )
        })?
}

#[tauri::command]
pub fn get_chunk_map(request: ChunkMapRequest) -> AppResult<ChunkMapResponse> {
    run_chunk_map(&request)
}

#[cfg(test)]
#[path = "commands_tests.rs"]
mod tests;
