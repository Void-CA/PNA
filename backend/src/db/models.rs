#![allow(clippy::too_many_arguments)]

use magic_orm::prelude::*;

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "periods",
    index(name = "ux_periods_code", columns = ["code"], unique)
)]
pub struct Period {
    pub id: i64,
    pub code: String,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "courses",
    index(name = "ux_courses_code", columns = ["code"], unique)
)]
pub struct Course {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "class_groups",
    index(
        name = "ux_class_groups_identity",
        columns = ["period_id", "course_id", "group_label"],
        unique
    )
)]
pub struct ClassGroup {
    pub id: i64,
    #[FK(Period)]
    pub period_id: i64,
    #[FK(Course)]
    pub course_id: i64,
    pub group_label: String,
    pub year_label: Option<String>,
    pub program_label: Option<String>,
    /// Líneas de metadatos originales, serializadas como JSON.
    pub description_lines: Option<String>,
    pub pinned: bool,
    pub archived_at: Option<i64>,
    pub last_opened_at: Option<i64>,
    pub open_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "students",
    index(name = "ux_students_carnet", columns = ["carnet"], unique)
)]
pub struct Student {
    pub id: i64,
    pub carnet: String,
    pub carnet_base: String,
    pub name: String,
    pub email: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "enrollments",
    index(
        name = "ux_enrollments_identity",
        columns = ["class_group_id", "student_id"],
        unique
    )
)]
pub struct Enrollment {
    pub id: i64,
    #[FK(ClassGroup)]
    pub class_group_id: i64,
    #[FK(Student)]
    pub student_id: i64,
    /// Programa/carrera que el archivo declara para esta inscripción.
    pub program: Option<String>,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "partials",
    index(
        name = "ux_partials_identity",
        columns = ["class_group_id", "ordinal"],
        unique
    )
)]
pub struct Partial {
    pub id: i64,
    #[FK(ClassGroup)]
    pub class_group_id: i64,
    pub ordinal: i64,
    pub label: String,
    /// Estado autoritativo del parcial. Se deriva del examen con
    /// `partial_closure` al importar notas y se lee desde aquí.
    pub status: String,
    /// Total planificado del parcial. Hoy siempre 100.
    pub planned_total: Option<f64>,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "evaluations",
    index(
        name = "ux_evaluations_identity",
        columns = ["partial_id", "name"],
        unique
    )
)]
pub struct Evaluation {
    pub id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub name: String,
    pub position: i64,
    /// Identidad institucional: `ordinary` o `exam`.
    pub kind: String,
    /// Importación que produjo esta evaluación. Puede ser nula en datos legacy.
    pub import_id: Option<i64>,
    pub max_score: Option<f64>,
    pub max_score_source: String,
    pub weight_percent: Option<f64>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "aggregate_columns",
    index(
        name = "ux_aggregate_columns_identity",
        columns = ["partial_id", "name"],
        unique
    )
)]
pub struct AggregateColumn {
    pub id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub name: String,
    pub kind: String,
    pub position: i64,
    pub weight_percent: Option<f64>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "grades",
    index(
        name = "ux_grades_identity",
        columns = ["enrollment_id", "evaluation_id"],
        unique
    )
)]
pub struct Grade {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(Evaluation)]
    pub evaluation_id: i64,
    pub status: String,
    pub numeric_value: Option<f64>,
    pub obtained: Option<f64>,
    pub total: Option<f64>,
    pub label: Option<String>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "attendance_sessions",
    index(
        name = "ux_attendance_sessions_identity",
        columns = ["partial_id", "session_date"],
        unique
    )
)]
pub struct AttendanceSessionRow {
    pub id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub session_date: String,
    pub label: String,
    pub position: i64,
    pub held: bool,
    /// Importación que produjo esta sesión. Puede ser nula en datos legacy.
    pub import_id: Option<i64>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "attendance_records",
    index(
        name = "ux_attendance_records_identity",
        columns = ["enrollment_id", "session_id"],
        unique
    )
)]
pub struct AttendanceRecordRow {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(AttendanceSessionRow)]
    pub session_id: i64,
    pub state: String,
}

#[allow(clippy::too_many_arguments)]
#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "partial_results",
    index(
        name = "ux_partial_results_identity",
        columns = ["enrollment_id", "partial_id"],
        unique
    )
)]
pub struct PartialResult {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub acu: Option<f64>,
    pub cec: Option<f64>,
    pub exa: Option<f64>,
    /// Nota parcial autoritativa: oficial si existe, calculada si no.
    pub np: Option<f64>,
    /// Nota parcial declarada por el archivo, sin fallback.
    pub official_np: Option<f64>,
    /// Suma de las notas de las evaluaciones.
    pub computed_np: Option<f64>,
    /// `official`, `computed` o `legacy`.
    pub np_source: Option<String>,
    /// Nota final declarada por el archivo, cuando existe.
    pub final_grade: Option<f64>,
    /// `official` o `null`.
    pub final_source: Option<String>,
    pub official_attendance_pct: Option<f64>,
    /// Fuente de los campos de notas de esta fila.
    pub grades_import_id: Option<i64>,
    /// Fuente del porcentaje oficial de asistencia.
    pub attendance_import_id: Option<i64>,
}

#[allow(clippy::too_many_arguments)]
#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "imports",
    index(name = "ix_imports_hash", columns = ["file_hash"]),
    index(name = "ix_imports_partial", columns = ["partial_id"])
)]
pub struct ImportRow {
    pub id: i64,
    pub file_name: String,
    pub file_hash: String,
    pub content_hash: Option<String>,
    pub size_bytes: i64,
    pub kind: String,
    pub period_code: String,
    pub course_code: String,
    pub group_label: String,
    #[FK(Partial)]
    pub partial_id: i64,
    pub imported_at: i64,
    pub stored_path: Option<String>,
    pub summary_json: Option<String>,
    /// Solo una importación activa por `(partial_id, kind)`.
    pub active: bool,
    pub superseded_at: Option<i64>,
    /// Fecha de modificación del archivo de origen, para detectar versiones anteriores.
    pub source_modified_at: Option<i64>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "enrollment_sources",
    index(
        name = "ux_enrollment_sources_identity",
        columns = ["enrollment_id", "import_id"],
        unique
    ),
    index(name = "ix_enrollment_sources_import", columns = ["import_id"])
)]
pub struct EnrollmentSource {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(ImportRow)]
    pub import_id: i64,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(
    table = "import_warnings",
    index(name = "ix_import_warnings_import", columns = ["import_id"])
)]
pub struct ImportWarningRow {
    pub id: i64,
    #[FK(ImportRow)]
    pub import_id: i64,
    pub code: String,
    pub message: String,
    pub row_index: Option<i64>,
    pub column_index: Option<i64>,
}

register_models!(
    Period,
    Course,
    ClassGroup,
    Student,
    Enrollment,
    Partial,
    Evaluation,
    AggregateColumn,
    Grade,
    AttendanceSessionRow,
    AttendanceRecordRow,
    PartialResult,
    ImportRow,
    EnrollmentSource,
    ImportWarningRow
);
