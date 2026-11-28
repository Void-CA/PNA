use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct AppInfo {
    pub version: String,
    pub database_path: String,
    pub data_dir: String,
    pub class_count: i64,
    pub student_count: i64,
    pub schema_version: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct BackupInfo {
    pub class_count: i64,
    pub student_count: i64,
    pub partial_count: i64,
    pub schema_version: i64,
    pub modified_at: Option<i64>,
}
