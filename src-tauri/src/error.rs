//! Errors that cross the IPC boundary.

use serde::Serialize;
use std::fmt;

/// Stable, machine-readable failure identifiers. The frontend localizes these;
/// [`AppError::message`] is only an English fallback.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    /// The seed input was empty or whitespace.
    SeedEmpty,
    /// A region minimum is greater than its maximum.
    RegionInvalid,
    /// A coordinate lies beyond the Minecraft world border.
    CoordinateOutOfBounds,
    /// A region side exceeds `search::MAX_REGION_SIDE` blocks.
    RegionTooLarge,
    /// The inner radius exceeds the outer radius, or the outer radius is zero.
    CoverageInvalid,
    /// The outer radius exceeds `coverage::MAX_OUTER_RADIUS`.
    CoverageTooLarge,
    /// The result limit is zero or exceeds `search::MAX_RESULT_LIMIT`.
    LimitInvalid,
    /// The region and coverage together exceed the search work budget.
    SearchTooLarge,
    /// The host failed while running the request.
    Internal,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: ErrorCode,
    pub message: String,
}

impl AppError {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{}", self.message)
    }
}

impl std::error::Error for AppError {}

pub type AppResult<T> = Result<T, AppError>;
