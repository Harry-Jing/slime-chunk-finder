//! Drives the registered commands through Tauri's mock runtime with the real
//! generated context, so the ACL manifest, the capability, and the JSON
//! payloads are exercised exactly as the webview would exercise them.

use super::*;
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{INVOKE_KEY, get_ipc_response, mock_builder};
use tauri::webview::InvokeRequest;

type TestResult = Result<(), Box<dyn std::error::Error>>;

/// Invokes `cmd` with `{ request }` and returns the command's success or
/// error payload as JSON.
fn invoke(cmd: &str, request: Value) -> Result<Result<Value, Value>, Box<dyn std::error::Error>> {
    let app = configure(mock_builder()).build(context())?;
    let webview = tauri::WebviewWindowBuilder::new(&app, "main", Default::default()).build()?;
    // The capability allows local origins only; in a `cargo test` build the
    // local origin is the configured dev URL, not the bundled custom protocol.
    let origin = match &app.config().build.dev_url {
        Some(dev_url) => dev_url.clone(),
        None => "tauri://localhost".parse()?,
    };

    let response = get_ipc_response(
        &webview,
        InvokeRequest {
            cmd: cmd.to_owned(),
            callback: CallbackFn(0),
            error: CallbackFn(1),
            url: origin,
            body: InvokeBody::Json(json!({ "request": request })),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.to_owned(),
        },
    );

    Ok(match response {
        Ok(body) => Ok(body.deserialize::<Value>()?),
        Err(error) => Err(error),
    })
}

#[test]
fn search_command_is_allowed_by_the_capability_and_returns_camel_case_json() -> TestResult {
    let response = invoke(
        "search_slime_chunks",
        json!({
            "seed": "slime",
            "region": { "minX": -300, "maxX": 300, "minZ": -300, "maxZ": 300 },
            "coverage": { "innerRadius": 24, "outerRadius": 128 },
            "limit": 3
        }),
    )?;

    let Ok(payload) = response else {
        return Err(format!("search failed: {response:?}").into());
    };
    assert_eq!(payload["seed"]["source"], Value::from("text"));
    assert!(payload["seed"]["value"].is_string());
    assert!(
        payload["coverage"]["blockCount"]
            .as_u64()
            .is_some_and(|count| count > 0)
    );
    assert!(
        payload["results"]
            .as_array()
            .is_some_and(|results| !results.is_empty() && results.len() <= 3)
    );
    assert!(payload["stats"]["positionsEvaluated"].is_u64());
    Ok(())
}

#[test]
fn chunk_map_command_returns_the_grid_for_a_center() -> TestResult {
    let response = invoke(
        "get_chunk_map",
        json!({
            "seed": "42",
            "center": { "x": 100, "z": -100 },
            "coverage": { "innerRadius": 0, "outerRadius": 16 }
        }),
    )?;

    let Ok(payload) = response else {
        return Err(format!("chunk map failed: {response:?}").into());
    };
    assert_eq!(payload["map"]["width"], Value::from(3));
    assert_eq!(payload["map"]["cells"].as_array().map(Vec::len), Some(9));
    assert_eq!(payload["map"]["centerX"], Value::from(100));
    Ok(())
}

#[test]
fn validation_errors_cross_the_boundary_as_codes() -> TestResult {
    let response = invoke(
        "search_slime_chunks",
        json!({
            "seed": "   ",
            "region": { "minX": 0, "maxX": 0, "minZ": 0, "maxZ": 0 },
            "coverage": { "innerRadius": 0, "outerRadius": 16 },
            "limit": 1
        }),
    )?;

    assert_eq!(
        response,
        Err(json!({ "code": "seed_empty", "message": "Enter a world seed." }))
    );
    Ok(())
}

#[test]
fn unknown_commands_are_rejected() -> TestResult {
    let response = invoke("greet", json!({}))?;

    assert!(response.is_err(), "unexpected success: {response:?}");
    Ok(())
}
