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
    Label(String),
}

impl GradeValue {
    /// Puntos obtenidos, si la celda representa una nota numérica.
    pub fn raw_score(&self) -> Option<f64> {
        match self {
            GradeValue::Numeric(value) => Some(*value),
            GradeValue::Fraction { obtained, .. } => Some(*obtained),
            GradeValue::Withdrawn | GradeValue::Absent | GradeValue::Label(_) => None,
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
}

/// Interpreta una celda de nota del sistema académico.
pub fn parse_cell(cell: Option<&str>) -> GradeValue {
    let Some(raw) = cell else {
        return GradeValue::Absent;
    };

    let value = raw.trim();
    if value.is_empty() {
        return GradeValue::Absent;
    }

    let upper = value.to_uppercase();
    if upper == "NP" || upper == "N/P" {
        return GradeValue::Absent;
    }
    if upper == "RM" {
        return GradeValue::Withdrawn;
    }

    if let Some((obtained, total)) = value.split_once('/') {
        let obtained = obtained.trim().replace(',', ".");
        let total = total.trim().replace(',', ".");
        if let (Ok(obtained), Ok(total)) = (obtained.parse::<f64>(), total.parse::<f64>())
            && total > 0.0
        {
            return GradeValue::Fraction { obtained, total };
        }
    }

    let numeric = value.replace(',', ".");
    if let Ok(number) = numeric.parse::<f64>() {
        return GradeValue::Numeric(number);
    }

    GradeValue::Label(upper)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_cell_variants() {
        assert_eq!(
            parse_cell(Some("9/10")),
            GradeValue::Fraction {
                obtained: 9.0,
                total: 10.0
            }
        );
        assert_eq!(parse_cell(Some("RM")), GradeValue::Withdrawn);
        assert_eq!(parse_cell(Some("np")), GradeValue::Absent);
        assert_eq!(parse_cell(Some("85.5")), GradeValue::Numeric(85.5));
        assert_eq!(
            parse_cell(Some("NSP")),
            GradeValue::Label("NSP".to_string())
        );
        assert_eq!(parse_cell(Some("AR")), GradeValue::Label("AR".to_string()));
        assert_eq!(parse_cell(None), GradeValue::Absent);
    }
}
