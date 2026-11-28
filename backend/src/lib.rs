pub mod app;
pub mod db;
pub mod domain;
pub mod features;

use std::fs;

use tauri::Manager;

use crate::app::state::AppState;
use crate::db::schema;
use crate::features::settings::backup;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;

            tauri::async_runtime::block_on(backup::apply_pending_restore(&app_data_dir))?;

            let database_path = app_data_dir.join("pna.db");
            let database_path = database_path.to_string_lossy().to_string();

            let pool = tauri::async_runtime::block_on(async move {
                let pool = magic_orm::sqlite::Sqlite::pool(&database_path).await?;
                schema::initialize(&pool).await?;
                Ok::<_, anyhow::Error>(pool)
            })?;

            app.manage(AppState { pool, app_data_dir });

            if let Err(error) = app::window::fit_window_to_monitor(app.handle()) {
                eprintln!("No se pudo ajustar el tamaño de la ventana: {error}");
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            features::imports::commands::preview_import,
            features::imports::commands::commit_import,
            features::attendance::commands::get_attendance_sheet,
            features::attendance::commands::set_attendance,
            features::attendance::commands::bulk_set_attendance,
            features::attendance::commands::create_attendance_session,
            features::attendance::commands::update_attendance_session,
            features::attendance::commands::delete_attendance_session,
            features::classes::commands::list_classes,
            features::classes::commands::get_class,
            features::classes::commands::delete_class,
            features::classes::commands::set_class_pinned,
            features::classes::commands::set_class_archived,
            features::classes::commands::touch_class,
            features::settings::commands::get_app_info,
            features::settings::commands::backup_database,
            features::settings::commands::inspect_backup,
            features::settings::commands::stage_restore,
            app::platform::save_bytes,
            app::platform::restart_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
