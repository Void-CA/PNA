use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EngineError {
    EmptyInput,
    ExcelError(String),
    UnsupportedSheet(String),
    MissingMetadata(String),
    NoStudents,
    NoEvaluations,
    NoSessions,
}

impl fmt::Display for EngineError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EngineError::EmptyInput => write!(f, "El archivo está vacío"),
            EngineError::ExcelError(message) => {
                write!(f, "No se pudo leer el archivo Excel: {message}")
            }
            EngineError::UnsupportedSheet(message) => {
                write!(f, "Formato de hoja no soportado: {message}")
            }
            EngineError::MissingMetadata(message) => {
                write!(f, "Faltan metadatos de la clase: {message}")
            }
            EngineError::NoStudents => write!(f, "La hoja no contiene estudiantes"),
            EngineError::NoEvaluations => write!(f, "La hoja no contiene evaluaciones"),
            EngineError::NoSessions => write!(f, "La hoja no contiene sesiones de asistencia"),
        }
    }
}

impl std::error::Error for EngineError {}
