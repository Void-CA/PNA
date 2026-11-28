use tauri::{LogicalSize, Manager};

pub fn fit_window_to_monitor(app: &tauri::AppHandle) -> tauri::Result<()> {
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
