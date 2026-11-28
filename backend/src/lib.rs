pub mod commands;
pub mod db;
pub mod error;
pub mod state;

use std::fs;

use tauri::{LogicalSize, Manager};

use crate::db::{restore, schema};
use crate::state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;

            tauri::async_runtime::block_on(restore::apply_pending_restore(&app_data_dir))?;

            let database_path = app_data_dir.join("pna.db");
            let database_path = database_path.to_string_lossy().to_string();

            let pool = tauri::async_runtime::block_on(async move {
                let pool = magic_orm::sqlite::Sqlite::pool(&database_path).await?;
                schema::initialize(&pool).await?;
                Ok::<_, anyhow::Error>(pool)
            })?;

            app.manage(AppState { pool, app_data_dir });

            if let Err(error) = fit_window_to_monitor(app.handle()) {
                eprintln!("No se pudo ajustar el tamaño de la ventana: {error}");
            }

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
            commands::classes::set_class_pinned,
            commands::classes::set_class_archived,
            commands::classes::touch_class,
            commands::app::get_app_info,
            commands::app::save_bytes,
            commands::app::backup_database,
            commands::app::inspect_backup,
            commands::app::stage_restore,
            commands::app::restart_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn fit_window_to_monitor(app: &tauri::AppHandle) -> tauri::Result<()> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    let Some(monitor) = window.current_monitor()? else {
        return Ok(());
    };

    let scale = monitor.scale_factor();
    if scale <= 0.0 {
        return Ok(());
    }

    let width = monitor.work_area().size.width as f64 / scale;
    let height = monitor.work_area().size.height as f64 / scale;
    let target_width = (width * 0.92).clamp(960.0, 1440.0);
    let target_height = (height * 0.92).clamp(540.0, 900.0);

    window.set_size(LogicalSize::new(target_width, target_height))?;
    window.center()?;
    Ok(())
}
