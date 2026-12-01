use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ErrorContext {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub operation: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub row: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub column: Option<usize>,
}

impl ErrorContext {
    fn empty() -> Self {
        Self {
            operation: None,
            file: None,
            row: None,
            column: None,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub context: Option<Box<ErrorContext>>,
}

pub type AppResult<T> = Result<T, AppError>;

impl AppError {
    pub fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            context: None,
        }
    }

    pub fn internal(message: impl std::fmt::Display) -> Self {
        Self::new("internal", message.to_string())
    }

    pub fn with_operation(mut self, operation: impl Into<String>) -> Self {
        self.context
            .get_or_insert_with(|| Box::new(ErrorContext::empty()))
            .operation = Some(operation.into());
        self
    }

    pub fn with_file(mut self, file: impl Into<String>) -> Self {
        self.context
            .get_or_insert_with(|| Box::new(ErrorContext::empty()))
            .file = Some(file.into());
        self
    }

    pub fn at_row(mut self, row: usize) -> Self {
        self.context
            .get_or_insert_with(|| Box::new(ErrorContext::empty()))
            .row = Some(row);
        self
    }

    pub fn at_column(mut self, column: usize) -> Self {
        self.context
            .get_or_insert_with(|| Box::new(ErrorContext::empty()))
            .column = Some(column);
        self
    }
}

impl std::fmt::Display for AppError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for AppError {}

impl From<crate::domain::EngineError> for AppError {
    fn from(error: crate::domain::EngineError) -> Self {
        let code = match &error {
            crate::domain::EngineError::EmptyInput => "empty_input",
            crate::domain::EngineError::ExcelError(_) => "excel_error",
            crate::domain::EngineError::UnsupportedSheet(_) => "unsupported_sheet",
            crate::domain::EngineError::MissingMetadata(_) => "missing_metadata",
            crate::domain::EngineError::NoStudents => "no_students",
            crate::domain::EngineError::NoEvaluations => "no_evaluations",
            crate::domain::EngineError::NoSessions => "no_sessions",
        };
        Self::new(code, error.to_string())
    }
}

impl From<sqlx::Error> for AppError {
    fn from(error: sqlx::Error) -> Self {
        eprintln!("[pna] database error: {error:?}");
        Self::new(
            "database_error",
            "No se pudo completar la operación. Intenta de nuevo.",
        )
    }
}

impl From<anyhow::Error> for AppError {
    fn from(error: anyhow::Error) -> Self {
        eprintln!("[pna] internal error: {error:?}");
        Self::new("internal", "No se pudo completar la operación.")
    }
}

impl From<std::io::Error> for AppError {
    fn from(error: std::io::Error) -> Self {
        eprintln!("[pna] io error: {error:?}");
        Self::new(
            "io_error",
            "No se pudo acceder al archivo. Verifica los permisos e intenta de nuevo.",
        )
    }
}

impl From<serde_json::Error> for AppError {
    fn from(error: serde_json::Error) -> Self {
        eprintln!("[pna] serialization error: {error:?}");
        Self::new(
            "serialization_error",
            "No se pudo procesar la información.",
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn engine_errors_keep_a_specific_code() {
        let error = AppError::from(crate::domain::EngineError::NoStudents);
        assert_eq!(error.code, "no_students");
        assert!(error.message.contains("estudiantes"));
    }

    #[test]
    fn context_is_optional_and_accumulates() {
        let error = AppError::new("parse_error", "No se pudo leer")
            .with_file("notas.xls")
            .at_row(4)
            .at_column(2)
            .with_operation("previsualizar importación");

        let context = error.context.unwrap();
        assert_eq!(context.file.as_deref(), Some("notas.xls"));
        assert_eq!(context.row, Some(4));
        assert_eq!(context.column, Some(2));
        assert_eq!(context.operation.as_deref(), Some("previsualizar importación"));
    }
}
