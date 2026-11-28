use crate::app::error::AppResult;

#[tauri::command(rename_all = "snake_case")]
pub async fn save_bytes(path: String, bytes: Vec<u8>) -> AppResult<()> {
    let path = std::path::PathBuf::from(path);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::write(path, bytes)?;
    Ok(())
}

#[tauri::command]
pub fn restart_app(app: tauri::AppHandle) {
    app.restart();
}
