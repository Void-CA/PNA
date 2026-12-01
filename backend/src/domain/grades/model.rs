use serde::{Deserialize, Serialize};

use crate::domain::parsing::metadata::ClassMetadata;

/// Valor de una celda de nota.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "status", content = "value", rename_all = "snake_case")]
pub enum GradeValue {
    Numeric(f64),
    Fraction { obtained: f64, total: f64 },
    Withdrawn,
    Absent,
    /// La celda está vacía: no sabemos si el estudiante no se presentó o si la
    /// evaluación todavía no se calificó.
    NotRecorded,
    Label(String),
}

impl GradeValue {
    /// Puntos obtenidos, si la celda representa una nota numérica.
    pub fn raw_score(&self) -> Option<f64> {
        match self {
            GradeValue::Numeric(value) => Some(*value),
            GradeValue::Fraction { obtained, .. } => Some(*obtained),
            GradeValue::Withdrawn
            | GradeValue::Absent
            | GradeValue::NotRecorded
            | GradeValue::Label(_) => None,
        }
    }

    pub fn is_applied(&self) -> bool {
        self.raw_score().is_some()
    }

    pub fn as_label(&self) -> Option<&str> {
        match self {
            GradeValue::Label(label) => Some(label),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AggregateKind {
    /// ACU[...] — suma de las evaluaciones acumuladas.
    Acu,
    /// CEC[...] — componente de evaluación docente (se trata como evaluación).
    Cec,
    /// EXA[...] — examen.
    Exa,
    /// NP — nota parcial oficial.
    Np,
    /// NOTA FINAL — promedio oficial de los parciales.
    Final,
    Other,
}

/// Identidad institucional de una evaluación.
///
/// El examen no es una evaluación ordinaria: es el instrumento que la
/// institución usa para cerrar y ponderar el parcial. Esta identidad se
/// persiste y se consume; no se vuelve a inferir desde el nombre en cada
/// módulo.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum EvaluationKind {
    Ordinary,
    Exam,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AggregateColumn {
    pub name: String,
    pub index: usize,
    pub kind: AggregateKind,
    pub weight_percent: Option<f64>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MaxScoreSource {
    /// Se obtuvo del denominador de una fracción (9/10).
    Fraction,
    /// Se obtuvo del peso del encabezado (CEC[10%], EXA[30%]).
    Weight,
    /// Se tomó el máximo observado en la columna.
    Observed,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct EvaluationColumn {
    pub name: String,
    pub index: usize,
    pub kind: EvaluationKind,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub weight_percent: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct GradeRecord {
    pub carnet: String,
    pub name: String,
    pub email: Option<String>,
    pub program: Option<String>,
    pub grades: Vec<GradeValue>,
    pub aggregates: Vec<GradeValue>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ParseWarning {
    pub code: String,
    pub message: String,
    pub row: Option<usize>,
    pub column: Option<usize>,
}

impl ParseWarning {
    pub fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            row: None,
            column: None,
        }
    }

    pub fn at_row(mut self, row: usize) -> Self {
        self.row = Some(row);
        self
    }

    pub fn at_column(mut self, column: usize) -> Self {
        self.column = Some(column);
        self
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ParsedGradebook {
    pub metadata: ClassMetadata,
    pub evaluations: Vec<EvaluationColumn>,
    pub aggregates: Vec<AggregateColumn>,
    pub records: Vec<GradeRecord>,
    pub warnings: Vec<ParseWarning>,
}

impl ParsedGradebook {
    pub fn aggregate(&self, kind: AggregateKind) -> Option<&AggregateColumn> {
        self.aggregates.iter().find(|column| column.kind == kind)
    }

    pub fn aggregate_index(&self, kind: AggregateKind) -> Option<usize> {
        self.aggregates
            .iter()
            .position(|column| column.kind == kind)
    }

    /// Suma de los pesos oficiales (ACU + CEC + EXA). Si no hay pesos, usa la
    /// suma de los máximos de las evaluaciones.
    pub fn declared_total(&self) -> f64 {
        let aggregate_weight: f64 = self
            .aggregates
            .iter()
            .filter(|column| matches!(column.kind, AggregateKind::Acu | AggregateKind::Exa))
            .filter_map(|column| column.weight_percent)
            .sum();

        let evaluation_weight: f64 = self
            .evaluations
            .iter()
            .filter_map(|column| column.weight_percent)
            .sum();

        let weighted = aggregate_weight + evaluation_weight;
        if weighted > 0.0 {
            return weighted;
        }

        self.evaluations
            .iter()
            .filter_map(|column| column.max_score)
            .sum()
    }

    pub fn official_np(&self, record: &GradeRecord) -> Option<f64> {
        let index = self.aggregate_index(AggregateKind::Np)?;
        record.aggregates.get(index).and_then(GradeValue::raw_score)
    }

    pub fn official_final(&self, record: &GradeRecord) -> Option<f64> {
        let index = self.aggregate_index(AggregateKind::Final)?;
        record.aggregates.get(index).and_then(GradeValue::raw_score)
    }

    pub fn computed_np(&self, record: &GradeRecord) -> f64 {
        record.grades.iter().filter_map(GradeValue::raw_score).sum()
    }

    pub fn np(&self, record: &GradeRecord) -> f64 {
        self.official_np(record)
            .unwrap_or_else(|| self.computed_np(record))
    }

    /// ¿El parcial tiene al menos una nota de examen mayor que 0?
    ///
    /// Es la señal que usa PNA para considerar cerrado un parcial. Se revisan
    /// tanto la evaluación con identidad `Exam` como el agregado `EXA`, porque
    /// algunos archivos solo traen el agregado. Un examen con todas las notas
    /// en 0 sigue pendiente.
    pub fn has_positive_exam_grade(&self) -> bool {
        if let Some(index) = self.aggregate_index(AggregateKind::Exa) {
            let weight_positive = self
                .aggregates
                .get(index)
                .and_then(|column| column.weight_percent)
                .is_none_or(|weight| weight > 0.0);

            if weight_positive
                && self.records.iter().any(|record| {
                    record
                        .aggregates
                        .get(index)
                        .and_then(GradeValue::raw_score)
                        .is_some_and(|score| score > 0.0)
                })
            {
                return true;
            }
        }

        self.evaluations
            .iter()
            .enumerate()
            .filter(|(_, evaluation)| evaluation.kind == EvaluationKind::Exam)
            .any(|(index, _)| {
                self.records.iter().any(|record| {
                    record
                        .grades
                        .get(index)
                        .and_then(GradeValue::raw_score)
                        .is_some_and(|score| score > 0.0)
                })
            })
    }

    /// ¿Hay al menos una nota aplicada? Sirve para detectar que un parcial ya
    /// tiene datos aunque todavía no tenga examen.
    pub fn has_applied_grades(&self) -> bool {
        self.records
            .iter()
            .any(|record| record.grades.iter().any(GradeValue::is_applied))
    }
}
