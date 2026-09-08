// Keep this ACL manifest in sync with `configure` in src/lib.rs.
// Declaring the commands generates `allow-<command>` permissions so the
// capability can list exactly what the frontend may call.
const APP_COMMANDS: &[&str] = &["search_slime_chunks", "get_chunk_map"];

fn main() -> Result<(), Box<dyn std::error::Error>> {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(APP_COMMANDS)),
    )?;

    Ok(())
}
