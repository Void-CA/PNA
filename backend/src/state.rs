use std::path::PathBuf;

use sqlx::SqlitePool;

pub struct AppState {
    pub pool: SqlitePool,
    pub app_data_dir: PathBuf,
}

impl AppState {
    pub fn imports_dir(&self) -> PathBuf {
        self.app_data_dir.join("imports")
    }

    pub fn database_path(&self) -> PathBuf {
        self.app_data_dir.join("pna.db")
    }
}
