//! Shared fixtures for unit tests.

use serde::Deserialize;

/// Contents of `testdata/slime/java-reference-v1.json`; see the README there.
#[derive(Debug, Deserialize)]
pub struct JavaReference {
    pub grids: Vec<ReferenceGrid>,
    pub cases: Vec<ReferenceCase>,
    pub next_int_10: Vec<ReferenceSequence>,
    pub next_int_bounds: Vec<ReferenceBoundedSequence>,
    pub string_hash_code: Vec<ReferenceHash>,
}

#[derive(Debug, Deserialize)]
pub struct ReferenceGrid {
    pub seed: i64,
    pub min_x: i32,
    pub max_x: i32,
    pub min_z: i32,
    pub max_z: i32,
    /// Rows indexed by `z` from `min_z`; characters indexed by `x` from `min_x`.
    pub rows: Vec<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReferenceCase {
    pub seed: i64,
    pub x: i32,
    pub z: i32,
    pub slime: bool,
}

#[derive(Debug, Deserialize)]
pub struct ReferenceSequence {
    pub seed: i64,
    pub values: Vec<i32>,
}

#[derive(Debug, Deserialize)]
pub struct ReferenceBoundedSequence {
    pub seed: i64,
    pub bound: i32,
    pub values: Vec<i32>,
}

#[derive(Debug, Deserialize)]
pub struct ReferenceHash {
    pub text: String,
    pub hash: i32,
}

pub fn java_reference() -> Result<JavaReference, serde_json::Error> {
    serde_json::from_str(include_str!("../testdata/slime/java-reference-v1.json"))
}
