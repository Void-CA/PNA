use serde::Serialize;

use crate::domain::grades::model::MaxScoreSource;

/// Escala usada para ponderar las evaluaciones.
///
/// No se mezclan porcentajes oficiales con máximos de puntuación: si no hay
/// pesos oficiales homogéneos se usa el máximo como puntos en juego; si tampoco
/// existe, se usan pesos iguales y se marca el supuesto.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum WeightBasis {
    Official,
    MaxScore,
    Equal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Validity {
    Valid,
    Provisional,
    Insufficient,
    NotApplicable,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum MetricNote {
    ZeroVariance,
    Ceiling,
    Floor,
    MaxInferred,
    MaxUnknown,
    LowCoverage,
    InsufficientSample,
    CiIncludesZero,
    WeightAssumed,
    WeightFromMaxScore,
    ExcludedComponent,
    HeterogeneousMax,
    OutOfRange,
    NoLoss,
    TooFewEvaluations,
    NegativeAlignment,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EvaluationRole {
    Instrument,
    Component,
}

#[derive(Debug, Clone, Serialize)]
pub struct Concentration {
    pub lost_points: Option<f64>,
    pub loss_per_participant: Option<f64>,
    pub roster_loss_contribution: Option<f64>,
    pub share: Option<f64>,
    pub validity: Validity,
    pub notes: Vec<MetricNote>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Alignment {
    pub rho: Option<f64>,
    pub ci_low: Option<f64>,
    pub ci_high: Option<f64>,
    pub tau_b: Option<f64>,
    pub n: usize,
    pub coverage: f64,
    pub sd_pct: f64,
    pub at_max_pct: f64,
    pub at_min_pct: f64,
    pub reference: String,
    pub validity: Validity,
    pub notes: Vec<MetricNote>,
}

#[derive(Debug, Clone, Serialize)]
pub struct EvaluationAnalytics {
    pub id: String,
    pub name: String,
    pub position: usize,
    pub role: EvaluationRole,
    pub weight: f64,
    pub weight_basis: WeightBasis,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub evaluated_count: usize,
    pub coverage: f64,
    pub mean_pct: Option<f64>,
    pub deficit_pct: Option<f64>,
    pub concentration: Option<Concentration>,
    pub alignment: Option<Alignment>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PartialEvaluationAnalytics {
    pub roster_size: usize,
    pub weight_basis: WeightBasis,
    pub evaluations: Vec<EvaluationAnalytics>,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct ClassAnalytics {
    pub partial1: Option<PartialEvaluationAnalytics>,
    pub partial2: Option<PartialEvaluationAnalytics>,
}
