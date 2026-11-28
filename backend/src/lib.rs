pub mod commands;
pub mod db;
pub mod error;
pub mod state;

use std::fs;

use tauri::Manager;

use crate::db::schema;
use crate::state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;

            let database_path = app_data_dir.join("pna.db");
            let database_path = database_path.to_string_lossy().to_string();

            let pool = tauri::async_runtime::block_on(async move {
                let pool = magic_orm::sqlite::Sqlite::pool(&database_path).await?;
                schema::initialize(&pool).await?;
                Ok::<_, anyhow::Error>(pool)
            })?;

            app.manage(AppState { pool, app_data_dir });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::imports::preview_import,
            commands::imports::commit_import,
            commands::attendance::get_attendance_sheet,
            commands::attendance::set_attendance,
            commands::attendance::bulk_set_attendance,
            commands::attendance::create_attendance_session,
            commands::attendance::update_attendance_session,
            commands::attendance::delete_attendance_session,
            commands::classes::list_classes,
            commands::classes::get_class,
            commands::classes::delete_class,
            commands::app::get_app_info,
            commands::app::save_bytes,
            commands::app::backup_database,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
