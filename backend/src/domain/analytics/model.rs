use serde::Serialize;

use crate::domain::grades::model::{EvaluationKind, MaxScoreSource};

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
    AllZero,
    PendingEvaluations,
    PlannedMismatch,
    StructureUnknown,
    SensitiveToWeights,
    SensitiveToComposition,
    SensitiveToReference,
    MissingNotAtRandom,
    ExamWithoutInstrument,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum PartialStatus {
    Open,
    Closed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum DataStatus {
    /// El denominador está completo: el parcial está cerrado o no quedan puntos.
    Complete,
    /// Se conocen puntos pendientes; las métricas son provisionales.
    Partial,
    /// No se puede saber cuántos puntos faltan.
    Unknown,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum IntervalKind {
    Confidence,
    Bounds,
}

#[derive(Debug, Clone, Copy, Serialize)]
pub struct Interval {
    pub low: f64,
    pub high: f64,
    pub level: f64,
    pub kind: IntervalKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EvaluationRole {
    /// Evaluación que produce evidencia del desempeño. Su `kind` distingue
    /// entre ordinaria y examen.
    Instrument,
    /// Componente administrativo (por ejemplo CEC) que no se analiza como
    /// instrumento independiente.
    Component,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ConsistencyBand {
    Stable,
    Moderate,
    Variable,
    Unknown,
}

#[derive(Debug, Clone, Serialize)]
pub struct StudentConsistency {
    pub carnet: String,
    pub name: String,
    pub evaluations_used: usize,
    /// Cantidad de evaluaciones ordinarias disponibles como referencia.
    pub ordinary_count: usize,
    pub coverage: f64,
    pub mean_pct: Option<f64>,
    pub sd_pct: Option<f64>,
    pub range_pct: Option<f64>,
    pub sd_percentile: Option<f64>,
    pub band: ConsistencyBand,
    pub validity: Validity,
    pub notes: Vec<MetricNote>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Concentration {
    pub lost_points: Option<f64>,
    pub loss_per_participant: Option<f64>,
    pub roster_loss_contribution: Option<f64>,
    pub share: Option<f64>,
    /// IC 95% por remuestreo de estudiantes.
    pub share_ci: Option<Interval>,
    /// Rango de la participación al cambiar la escala de pesos.
    pub share_weight_range: Option<Interval>,
    /// Rango de la participación al excluir una evaluación a la vez.
    pub share_composition_range: Option<Interval>,
    /// Cotas de identificación parcial por evaluaciones pendientes.
    pub share_bounds: Option<Interval>,
    pub validity: Validity,
    pub notes: Vec<MetricNote>,
}

/// Asociación estadística con el composite de evaluaciones ordinarias.
/// No es alineación curricular: esa requiere un mapa de contenidos que PNA
/// todavía no captura.
#[derive(Debug, Clone, Serialize)]
pub struct Alignment {
    pub rho: Option<f64>,
    pub ci_low: Option<f64>,
    pub ci_high: Option<f64>,
    pub tau_b: Option<f64>,
    /// Rango de `rho` al excluir una evaluación de la referencia a la vez.
    pub loo_range: Option<Interval>,
    pub loo_sign_changes: bool,
    /// Diferencia de rendimiento restante entre estudiantes sin y con nota en
    /// esta evaluación. Solo se calcula si hay faltantes.
    pub missingness_gap: Option<f64>,
    pub missingness_flagged: bool,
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
    pub kind: EvaluationKind,
    pub role: EvaluationRole,
    pub weight: f64,
    pub weight_basis: WeightBasis,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub evaluated_count: usize,
    pub coverage: f64,
    /// Todos los estudiantes tienen 0. Es probable que la evaluación aún no
    /// se haya realizado y no se trate como puntos perdidos en la proyección.
    pub all_zero: bool,
    pub mean_pct: Option<f64>,
    pub deficit_pct: Option<f64>,
    pub concentration: Option<Concentration>,
    pub alignment: Option<Alignment>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ExamSource {
    /// La fuente trae una columna de examen con sus notas.
    Evaluation,
    /// La fuente solo trae el agregado oficial `EXA`.
    Aggregate,
    /// Coinciden una columna de examen y el agregado oficial.
    Both,
}

/// Lectura específica del examen como checkpoint integrador.
///
/// No afirma cobertura curricular ni representatividad: solo contrasta el
/// resultado del examen con el desempeño ordinario que sí está en los datos.
#[derive(Debug, Clone, Serialize)]
pub struct ExamAnalytics {
    pub evaluation_id: Option<String>,
    pub source: ExamSource,
    pub weight: Option<f64>,
    /// Promedio de los puntos oficiales del agregado `EXA`, si existe.
    pub official_mean: Option<f64>,
    pub mean_pct: Option<f64>,
    pub evaluated_count: usize,
    pub coverage: f64,
    pub ordinary_mean_pct: Option<f64>,
    /// `exam_pct - ordinary_composite_pct`.
    pub gap_pct: Option<f64>,
    pub association: Option<Alignment>,
    pub validity: Validity,
    pub notes: Vec<MetricNote>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PartialEvaluationAnalytics {
    pub roster_size: usize,
    pub status: PartialStatus,
    pub planned_total: Option<f64>,
    /// Puntos de las evaluaciones aplicadas (excluye all-zero y sin datos).
    pub evaluated_weight: f64,
    pub observed_weight: f64,
    pub pending_weight: Option<f64>,
    pub data_status: DataStatus,
    pub weight_basis: WeightBasis,
    pub evaluations: Vec<EvaluationAnalytics>,
    pub consistency: Vec<StudentConsistency>,
    pub exam: Option<ExamAnalytics>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ProjectionPhase {
    /// Proyección construida con el primer parcial y los puntos que quedan de
    /// ambos parciales. El segundo parcial todavía no tiene datos.
    Partial1,
    /// Proyección construida con ambos parciales disponibles.
    Partial2,
    /// Ambos parciales están cerrados; el resultado es definitivo.
    Definitive,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ProjectionStatus {
    Definitive,
    /// Ya suma los 139 puntos necesarios entre ambos parciales.
    Assured,
    /// Puede aprobar con una exigencia baja sobre los puntos que quedan.
    Feasible,
    /// Puede aprobar, pero necesita más de la mitad de los puntos que quedan.
    Conditional,
    /// Puede aprobar, pero necesita casi todos los puntos que quedan.
    Risky,
    Impossible,
    Unknown,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ScenarioKind {
    Threshold,
    Conservative,
    Central,
    Favorable,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProjectionScenario {
    pub kind: ScenarioKind,
    pub np2_final: Option<f64>,
    pub final_grade: Option<f64>,
    pub passed: Option<bool>,
    pub rate: Option<f64>,
    pub provisional: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct StudentProjection {
    pub carnet: String,
    pub name: String,
    pub phase: ProjectionPhase,
    pub np1: Option<f64>,
    pub np2_current: Option<f64>,
    /// Puntos del segundo parcial que ya están en el archivo (evaluados).
    pub np2_evaluated: Option<f64>,
    /// Puntos ya perdidos en lo evaluado del segundo parcial.
    pub np2_lost: Option<f64>,
    /// Máximo NP2 que el estudiante puede alcanzar si gana todos los puntos
    /// que quedan por definir.
    pub np2_max_achievable: Option<f64>,
    pub final_grade: Option<f64>,
    pub passed: Option<bool>,
    /// Puntos que el estudiante necesita ganar desde ahora para alcanzar 139.
    pub need_remaining: Option<f64>,
    pub remaining_min: Option<f64>,
    pub remaining_max: Option<f64>,
    pub required_rate_low: Option<f64>,
    pub required_rate_high: Option<f64>,
    pub required_percentile: Option<f64>,
    pub percentile_n: usize,
    pub percentile_provisional: bool,
    pub scenarios: Vec<ProjectionScenario>,
    pub status: ProjectionStatus,
    pub notes: Vec<MetricNote>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClassProjection {
    pub phase: ProjectionPhase,
    pub partial1_status: PartialStatus,
    pub partial2_status: PartialStatus,
    pub planned_total: Option<f64>,
    pub observed_weight: f64,
    pub pending_weight: Option<f64>,
    pub data_status: DataStatus,
    pub students: Vec<StudentProjection>,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct ClassAnalytics {
    pub partial1: Option<PartialEvaluationAnalytics>,
    pub partial2: Option<PartialEvaluationAnalytics>,
    pub projection: Option<ClassProjection>,
}
