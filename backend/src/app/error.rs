use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: String,
    pub message: String,
}

pub type AppResult<T> = Result<T, AppError>;

impl AppError {
    pub fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
        }
    }

    pub fn internal(message: impl std::fmt::Display) -> Self {
        Self::new("internal", message.to_string())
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
        Self::new("parse_error", error.to_string())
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
        eprintln!("[pna] database error: {error:?}");
        Self::new(
            "database_error",
            "No se pudo completar la operación. Intenta de nuevo.",
        )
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
        Self::new("serialization_error", "No se pudo procesar la información.")
    }
}
