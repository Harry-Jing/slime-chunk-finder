//! World seed parsing with Minecraft's rules.
//!
//! `WorldOptions.parseSeed` trims the input, uses it directly when
//! `Long.parseLong` accepts it, and otherwise hashes the text with
//! `String.hashCode()`. Only the empty case differs: the game picks a random
//! seed, this app reports an error because a search needs a definite world.

use crate::error::{AppError, AppResult, ErrorCode};
use crate::java_random::string_hash_code;
use serde::Serialize;

/// How the numeric seed was derived from the user's input.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum SeedSource {
    /// The input was a decimal `long`.
    Numeric,
    /// The input was hashed with `String.hashCode()`.
    Text,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WorldSeed {
    pub value: i64,
    pub source: SeedSource,
}

impl WorldSeed {
    pub fn parse(input: &str) -> AppResult<Self> {
        // Java's `String.trim()` strips code units up to U+0020 only.
        let trimmed = input.trim_matches(|character: char| character <= '\u{20}');
        if trimmed.is_empty() {
            return Err(AppError::new(ErrorCode::SeedEmpty, "Enter a world seed."));
        }

        Ok(match parse_java_long(trimmed) {
            Some(value) => Self {
                value,
                source: SeedSource::Numeric,
            },
            None => Self {
                value: i64::from(string_hash_code(trimmed)),
                source: SeedSource::Text,
            },
        })
    }
}

/// `Long.parseLong` accepts an optional sign followed by decimal digits. Java
/// also accepts other Unicode decimal digits; those are treated as text here.
fn parse_java_long(text: &str) -> Option<i64> {
    let digits = text.strip_prefix(['+', '-']).unwrap_or(text);
    if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }

    text.parse().ok()
}

#[cfg(test)]
#[path = "seed_tests.rs"]
mod tests;
