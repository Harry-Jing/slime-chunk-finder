// Keep this ACL manifest in sync with `configure` in src/lib.rs.
// Declaring the commands generates `allow-<command>` permissions so the
// capability can list exactly what the frontend may call.
const APP_COMMANDS: &[&str] = &["search_slime_chunks", "get_chunk_map"];

fn main() -> Result<(), Box<dyn std::error::Error>> {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc")
    {
        // tauri-build embeds Common Controls v6 only in app binaries. Declaring
        // it at link time also gives Windows test executables a v6 manifest;
        // without it they fail to start with STATUS_ENTRYPOINT_NOT_FOUND.
        // Remove this workaround after https://github.com/tauri-apps/tauri/issues/13419 is fixed.
        println!(
            "cargo::rustc-link-arg=/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'"
        );
    }

    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(APP_COMMANDS)),
    )?;

    Ok(())
}
