mod commands;
mod coverage;
mod error;
mod java_random;
mod search;
mod seed;
mod slime;

#[cfg(test)]
mod test_support;

/// The generated application context: config, icons, capabilities, and the
/// ACL manifest. `generate_context!` may be expanded only once per crate.
fn context<R: tauri::Runtime>() -> tauri::Context<R> {
    tauri::generate_context!()
}

/// Registers the commands on any runtime so tests can build the same app on
/// the mock runtime. Keep the list in sync with `build.rs`.
fn configure<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder.invoke_handler(tauri::generate_handler![
        commands::search_slime_chunks,
        commands::get_chunk_map
    ])
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
#[expect(
    clippy::expect_used,
    reason = "Tauri startup failure is unrecoverable and should include the canonical startup context."
)]
pub fn run() {
    configure(tauri::Builder::default())
        .run(context())
        .expect("error while running tauri application");
}

#[cfg(test)]
#[path = "lib_tests.rs"]
mod tests;
