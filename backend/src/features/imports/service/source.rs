use std::fs;
use std::path::PathBuf;
use std::time::UNIX_EPOCH;

use serde_json::json;
use sha2::{Digest, Sha256};

use crate::app::error::{AppError, AppResult};
use crate::domain::{
    AggregateKind, ClassMetadata, EvaluationKind, ParseWarning, AttendanceSheet, Gradebook,
    ParsedSheet, SheetKind, detect_and_parse,
};

mod storage;

pub(super) use storage::{merge_metadata, required};

const MAX_FILE_SIZE: u64 = 20 * 1024 * 1024;

pub(super) struct SourceFile {
    pub(super) path: String,
    pub(super) file_name: String,
    pub(super) file_hash: String,
    pub(super) content_hash: String,
    pub(super) size_bytes: i64,
    pub(super) modified_at: Option<i64>,
    /// Se completa antes de abrir la transacción de persistencia.
    pub(super) stored_path: Option<String>,
    parsed: ParsedSheet,
}

impl SourceFile {
    pub(super) fn gradebook(&self) -> Option<&Gradebook> {
        self.parsed.gradebook()
    }

    pub(super) fn attendance(&self) -> Option<&AttendanceSheet> {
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
    let source_label = path_buf
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or(path)
        .to_string();
    let extension = path_buf
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    if !matches!(extension.as_str(), "xls" | "xlsx") {
        return Err(AppError::new(
            "unsupported_file",
            format!("El archivo {path} no es un Excel .xls o .xlsx"),
        )
        .with_file(&source_label));
    }

    let metadata = fs::metadata(&path_buf).map_err(|error| {
        AppError::from(error).with_file(&source_label)
    })?;
    let modified_at = metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64);
    if metadata.len() > MAX_FILE_SIZE {
        return Err(AppError::new(
            "file_too_large",
            format!("El archivo {path} supera el tamaño máximo permitido"),
        )
        .with_file(&source_label));
    }

    let bytes = fs::read(&path_buf)
        .map_err(|error| AppError::from(error).with_file(&source_label))?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let hash = format!("{:x}", hasher.finalize());

    let parsed = detect_and_parse(&bytes)
        .map_err(|error| AppError::from(error).with_file(&source_label))?;
    let content_hash = compute_content_hash(&parsed);

    let parsed_metadata = parsed.metadata();
    if parsed_metadata.period.is_none()
        || parsed_metadata.course_code.is_none()
        || parsed_metadata.group_label.is_none()
    {
        return Err(AppError::new(
            "missing_metadata",
            format!("{source_label}: faltan metadatos de periodo, asignatura o grupo."),
        )
        .with_file(&source_label));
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
        modified_at,
        stored_path: None,
        parsed,
    })
}

pub(super) fn suggest_partial(source: &SourceFile) -> Option<i64> {
    let gradebook = source.gradebook()?;
    if gradebook.aggregate(AggregateKind::Final).is_some() {
        return Some(1);
    }
    if gradebook
        .evaluations
        .iter()
        .any(|evaluation| evaluation.kind == EvaluationKind::Exam)
    {
        return Some(2);
    }
    if gradebook.aggregate(AggregateKind::Exa).is_some_and(|column| {
        column.weight_percent.is_none_or(|weight| weight > 0.0)
    }) {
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
