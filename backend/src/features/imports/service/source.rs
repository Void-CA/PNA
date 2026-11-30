use std::fs;
use std::path::{Path, PathBuf};

use chrono::Utc;
use serde_json::json;
use sha2::{Digest, Sha256};

use crate::app::error::{AppError, AppResult};
use crate::domain::{
    AggregateKind, ClassMetadata, ParseWarning, ParsedAttendance, ParsedGradebook, ParsedSheet,
    SheetKind, detect_and_parse,
};

const MAX_FILE_SIZE: u64 = 20 * 1024 * 1024;

pub(super) struct SourceFile {
    pub(super) path: String,
    pub(super) file_name: String,
    pub(super) file_hash: String,
    pub(super) content_hash: String,
    pub(super) size_bytes: i64,
    parsed: ParsedSheet,
}

impl SourceFile {
    pub(super) fn gradebook(&self) -> Option<&ParsedGradebook> {
        self.parsed.gradebook()
    }

    pub(super) fn attendance(&self) -> Option<&ParsedAttendance> {
        self.parsed.attendance()
    }

    pub(super) fn metadata(&self) -> &ClassMetadata {
        self.parsed.metadata()
    }

    pub(super) fn warnings(&self) -> &[ParseWarning] {
        self.parsed.warnings()
    }

    pub(super) fn kind(&self) -> SheetKind {
        self.parsed.kind()
    }

    pub(super) fn kind_label(&self) -> &'static str {
        match self.kind() {
            SheetKind::Grades => "grades",
            SheetKind::Attendance => "attendance",
        }
    }
}

pub(super) fn read_source(path: &str) -> AppResult<SourceFile> {
    let path_buf = PathBuf::from(path);
    let extension = path_buf
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    if !matches!(extension.as_str(), "xls" | "xlsx") {
        return Err(AppError::new(
            "unsupported_file",
            format!("El archivo {path} no es un Excel .xls o .xlsx"),
        ));
    }

    let metadata = fs::metadata(&path_buf)?;
    if metadata.len() > MAX_FILE_SIZE {
        return Err(AppError::new(
            "file_too_large",
            format!("El archivo {path} supera el tamaño máximo permitido"),
        ));
    }

    let bytes = fs::read(&path_buf)?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let hash = format!("{:x}", hasher.finalize());

    let parsed = detect_and_parse(&bytes)?;
    let content_hash = compute_content_hash(&parsed);

    let parsed_metadata = parsed.metadata();
    if parsed_metadata.period.is_none()
        || parsed_metadata.course_code.is_none()
        || parsed_metadata.group_label.is_none()
    {
        return Err(AppError::new(
            "missing_metadata",
            format!(
                "{}: faltan metadatos de periodo, asignatura o grupo",
                path_buf
                    .file_name()
                    .and_then(|name| name.to_str())
                    .unwrap_or(path)
            ),
        ));
    }

    Ok(SourceFile {
        path: path.to_string(),
        file_name: path_buf
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or(path)
            .to_string(),
        file_hash: hash,
        content_hash,
        size_bytes: bytes.len() as i64,
        parsed,
    })
}

pub(super) fn copy_source_file(app_data_dir: &Path, source: &SourceFile) -> AppResult<String> {
    let imports_dir = app_data_dir.join("imports");
    fs::create_dir_all(&imports_dir)?;

    let extension = Path::new(&source.file_name)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("xls");
    let destination = imports_dir.join(format!("{}.{}", source.file_hash, extension));

    if !destination.exists() {
        fs::copy(&source.path, &destination)?;
    }

    Ok(destination.to_string_lossy().to_string())
}

pub(super) fn merge_metadata(target: &mut ClassMetadata, source: &ClassMetadata) {
    if target.period.is_none() {
        target.period = source.period.clone();
    }
    if target.course_code.is_none() {
        target.course_code = source.course_code.clone();
    }
    if target.course_name.is_none() {
        target.course_name = source.course_name.clone();
    }
    if target.group_label.is_none() {
        target.group_label = source.group_label.clone();
    }
    if target.year_label.is_none() {
        target.year_label = source.year_label.clone();
    }
    if target.program_label.is_none() {
        target.program_label = source.program_label.clone();
    }
}

pub(super) fn required<'a>(value: &'a Option<String>, field: &str) -> AppResult<&'a str> {
    value
        .as_deref()
        .ok_or_else(|| AppError::new("missing_metadata", format!("Falta el {field}")))
}

pub(super) fn now_ms() -> i64 {
    Utc::now().timestamp_millis()
}

pub(super) fn suggest_partial(source: &SourceFile) -> Option<i64> {
    let gradebook = source.gradebook()?;
    if gradebook.aggregate(AggregateKind::Final).is_some() {
        return Some(1);
    }
    if gradebook
        .evaluations
        .iter()
        .any(|evaluation| evaluation.name.to_lowercase().contains("examen"))
    {
        return Some(2);
    }
    None
}

/// Huella canónica de los datos parseados. Ignora el formato del Excel y las
/// advertencias para reconocer un reexport con la misma información.
fn compute_content_hash(parsed: &ParsedSheet) -> String {
    let payload = match parsed {
        ParsedSheet::Grades(gradebook) => json!({
            "kind": "grades",
            "period": &gradebook.metadata.period,
            "course_code": &gradebook.metadata.course_code,
            "group_label": &gradebook.metadata.group_label,
            "evaluations": &gradebook.evaluations,
            "aggregates": &gradebook.aggregates,
            "records": &gradebook.records,
        }),
        ParsedSheet::Attendance(attendance) => json!({
            "kind": "attendance",
            "period": &attendance.metadata.period,
            "course_code": &attendance.metadata.course_code,
            "group_label": &attendance.metadata.group_label,
            "sessions": &attendance.sessions,
            "records": &attendance.records,
        }),
    };

    let mut hasher = Sha256::new();
    hasher.update(serde_json::to_vec(&payload).unwrap_or_default());
    format!("{:x}", hasher.finalize())
}
