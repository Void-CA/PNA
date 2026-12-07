# Factibilidad de datos

**Estado:** auditoría del backend actual y de la base local. El objetivo es evitar diseñar exploraciones que los datos no pueden sostener.

> **Actualización 2026-12-03:** el dataset canónico se implementó en `backend/src/domain/analytics/dataset.rs` y se expone en `ClassDetail.dataset`. La matriz normalizada, `ordinaryPct`, `examPct` y `contextGap` ya están disponibles por estudiante. La regla all-zero se alineó en consistencia, alineación y compuesto ordinario. Las brechas 1, 2 y 9 quedaron cubiertas por esa implementación.

## Fuentes

La vista recibe un `ClassDetail` con:

- `metadata` y `partials`.
- `course`: `CourseAnalysis` con parciales, asistencias y resumen por estudiante.
- `analytics`: `ClassAnalytics` con analítica por parcial, consistencia, examen y proyección.
- `inconsistencies`.

No hay endpoint separado de análisis: todo se deriva del detalle de la clase. Cualquier exploración nueva debe construirse sobre estos datos o sobre una extensión explícita del contrato.

## Inventario de campos

### Parcial y evaluaciones

| Campo | Disponible | Uso |
| --- | --- | --- |
| `partials[].status` (`open`/`closed`) | Sí | Fase, cierre, evidencia. |
| `partials[].planned_total`, `observed_total`, `pending_total` | Sí | Cobertura y cierre. |
| `evaluations[].kind` (`ordinary`/`exam`) | Sí | Contexto, coherencia, examen. |
| `evaluations[].max_score` + `max_score_source` | Sí | Normalización; `fraction`, `weight`, `observed`, `unknown`. |
| `evaluations[].weight_percent` | Parcial | Puede ser `null`; en la base real casi todas las evaluaciones no tienen peso oficial. |
| `evaluations[].applied`, `all_zero` | Sí | Exclusión de evaluación no realizada. |
| `evaluations[].average`, `std_dev`, `highest`, `lowest` | Sí | Distribución base, no suficiente para el análisis. |
| `analytics.evaluations[].role` (`instrument`/`component`) | Sí | Excluir CEC/componentes. |
| `analytics.evaluations[].weight`, `weight_basis` | Sí | Ponderación efectiva. |
| `analytics.evaluations[].coverage`, `evaluated_count` | Sí | Integridad y comparabilidad. |
| `analytics.evaluations[].mean_pct`, `deficit_pct` | Sí | Dificultad. |
| `analytics.evaluations[].concentration` | Sí | Pérdida, share, IC, sensibilidad. |
| `analytics.evaluations[].alignment` | Sí | Coherencia, IC, LOO, faltantes, techo/suelo. |

### Estudiantes y notas

| Campo | Disponible | Uso |
| --- | --- | --- |
| `students[].carnet`, `name`, `program` | Sí | Identidad y segmentos. |
| `students[].grades[]` | Sí | Matriz de notas por evaluación; base para normalizar. |
| `GradeValue` (`numeric`, `fraction`, `withdrawn`, `absent`, `not_recorded`, `label`) | Sí | Motivo de ausencia y normalización. |
| `students[].np`, `official_np`, `computed_np`, `np_source` | Sí | Resultado del parcial. |
| `students[].percentile`, `top` | Sí | Selección por resultado y posición. |
| `students[].lost_points` | Sí | Pérdida total del parcial, no por evaluación. |
| `students[].in_progress` | Sí | Exclusión de estudiantes sin notas aplicadas. |
| `course.students[].final_grade`, `final_top`, `final_percentile` | Sí | Resultado global y selección por banda. |
| `course.students[].outcome`, `passed`, `final_is_definitive` | Sí | Resultado y cierre. |

### Analítica agregada

| Campo | Disponible | Uso |
| --- | --- | --- |
| `consistency[]` | Sí | `mean_pct`, `sd_pct`, `range_pct`, `coverage`, `evaluations_used`, `ordinary_count`, `band`, `validity`, `notes`. |
| `exam` | Sí | `source`, `mean_pct`, `ordinary_mean_pct`, `gap_pct`, `coverage`, `association`, `validity`. |
| `projection[]` | Sí | `status`, `need_remaining`, `remaining_min/max`, `required_rate_low/high`, `required_percentile`, `scenarios`. |
| `attendance[].students[]` | Sí | `pct`, `official_pct`, `right`, conteos, `states[]`. |
| `attendance[].sessions[]` | Sí | Sesiones, fechas, asistencia por sesión. |

## Matriz de factibilidad

| Exploración | Estado | Qué falta o qué cuidar |
| --- | --- | --- |
| **C1 · comparar parciales** | Disponible | `np1`/`np2` existen; P2 suele estar abierto. Hay que emparejar y declarar contenido distinto. |
| **C2 · comparar evaluaciones** | Disponible | La matriz normalizada ya está en `dataset.scores`. |
| **C3 · ordinario vs examen** | Disponible | `dataset.profiles[].partialX.ordinary_pct`, `exam_pct` y `context_gap`. |
| **C4 · comparar segmentos** | Disponible | Segmentos derivables de asistencia, nivel, cobertura o programa. |
| **C5 · concentración de pérdida** | Disponible | `concentration` ya calcula share, IC y sensibilidad. |
| **R1 · asistencia vs rendimiento** | Disponible con fase | P2 puede no tener asistencia; la base real solo tiene P1. |
| **R2 · asociación entre evaluaciones** | Disponible | Usa `dataset.scores` y emparejamiento por carnet. |
| **R3 · consistencia vs nivel** | Disponible | `consistency` ya existe; cuidar all-zero y cantidad de evaluaciones. |
| **R4 · evaluaciones atípicas** | Disponible | `alignment` ya existe; no confundir con alineación curricular. |
| **S1 · resultados similares** | Disponible | `final_grade`/`np`/percentil + perfiles derivables. |
| **S2 · mismos resultados, distintos recorridos** | Disponible | Perfiles normalizados y `context_gap` por estudiante en el dataset. |
| **S3 · espacio de comportamiento** | Disponible | Nivel, consistencia, cobertura y contexto por estudiante. |
| **F1 · transiciones** | Disponible | `np1`/`np2`, percentiles/tops y estados; P2 abierto. |
| **I1 · outliers** | Depende de la exploración | Necesita una métrica de distancia declarada. |
| **I2 · diferencia de perfiles** | Disponible | Misma base que S2: `dataset.scores` y perfiles. |

## Brechas reales

### 1. Matriz normalizada por estudiante/evaluación (resuelto)

`grades[]` guarda el valor crudo; `max_score` y `max_score_source` permiten normalizar:

- fracción: `obtained / total * 100`;
- numérico: `value / max_score * 100`, si el máximo se conoce;
- retirado/ausente/sin registrar/etiqueta: sin valor numérico.

El backend ya hacía esta normalización en `EvaluationContext`, pero no la exponía. **Resuelto:** `dataset.scores` expone la matriz normalizada con `pct` y `missing_reason`, usando las mismas reglas que la analítica.

### 2. Compuesto ordinario y brecha por estudiante (resuelto)

`exam.gap_pct` era un agregado. **Resuelto:** `dataset.profiles[].partialX` expone:

- `ordinary_pct` por estudiante (compuesto ponderado de evaluaciones ordinarias);
- `exam_pct` por estudiante (si el examen es instrumento);
- `context_gap = ordinary_pct - exam_pct`;
- cobertura, consistencia y motivo de exclusión.

C3, S2 y S3 ya pueden calcularse por estudiante.

### 3. No hay descomposición de pérdida por estudiante/evaluación

`lost_points` es total por parcial; `concentration` es por evaluación. Para “qué segmentos concentran la pérdida” o “quién pierde puntos en qué evaluación” hace falta una matriz de puntos perdidos por estudiante/evaluación, con pesos y normalización.

**Recomendación:** no incluir segmentación de pérdida en v1; primero resolver la matriz canónica. La pérdida por evaluación ya es útil y está disponible.

### 4. El examen no siempre existe como instrumento

`ExamSource` distingue `evaluation`, `aggregate` y `both`. Si solo hay `aggregate`, no hay notas por estudiante; C3 por estudiante no es posible. La base real tiene P1 con instrumento + agregado, y P2 sin examen.

**Recomendación:** la exploración debe declarar la fuente y, si es agregada, limitarse al agregado y marcar “sin instrumento”.

### 5. La base puede no tener pesos oficiales

En la base local, casi todas las evaluaciones tienen `weight_percent = null`; el backend cae a `WeightBasis::MaxScore`. Esto es válido, pero cambia la lectura:

- la pérdida se calcula con puntos en juego, no con ponderación oficial;
- la alineación usa el compuesto ponderado por máximos;
- la sensibilidad a pesos puede no tener un rango oficial.

**Recomendación:** mostrar siempre la base de pesos en la evidencia. No llamar “peso oficial” a lo que es máximo de la evaluación.

### 6. La asistencia no siempre acompaña al parcial

La base real tiene asistencia solo en P1. R1 debe ocultarse o marcar “sin asistencia” en P2, no inventar datos.

### 7. Los parciales suelen estar abiertos

La base real tiene P2 abierto y sin examen. C1, F1 y el cierre deben ser explícitos sobre el estado; no tratar un parcial abierto como cierre definitivo.

### 8. Hay etiquetas y valores no numéricos

La base real tiene 23 celdas con etiqueta (`label`) y 63 numéricas; no hay `absent`/`withdrawn` en esta muestra, pero el contrato los contempla. Toda exploración debe excluir o clasificar esos valores, no convertirlos en 0.

### 9. All-zero no tenía una regla única en el backend (resuelto)

`build_consistency` incluía los valores 0 de una evaluación all-zero y agregaba una nota, y `ordinary_composites` también los incluía al calcular la referencia del examen. **Resuelto:** `EvaluationSeries.all_zero` se calcula con los valores crudos, y las evaluaciones all-zero se excluyen de consistencia, alineación y compuesto ordinario. La regla se aplica en un solo lugar y el dataset la refleja con `missing_reason = all_zero`.

## Lo que no existe y no se debe diseñar

| Capacidad | Por qué no |
| --- | --- |
| Análisis por ítem | No hay respuestas por pregunta; solo totales por evaluación. |
| Cobertura curricular / temas | No hay resultados de aprendizaje ni mapa de contenidos. |
| Comparación entre clases | El detalle es de una clase; no hay referencia histórica ni normativa. |
| Predicción | La proyección es un escenario, no un modelo predictivo. |
| Causalidad | Los datos son observacionales; no hay intervención ni control. |
| Clustering automático | No hay base suficiente para etiquetas estables; además impone categorías. |

## Dataset canónico propuesto

Antes de implementar exploraciones, construir una capa única:

```ts
interface AnalysisDataset {
  roster: AnalysisStudent[];
  evaluations: AnalysisEvaluation[];
  partials: Record<1 | 2, AnalysisPartial>;
  scores: AnalysisScore[];        // carnet + evaluation_id + pct + missing_reason
  profiles: AnalysisProfile[];    // ordinary_pct, exam_pct, context_gap, coverage, consistency
  attendance: AnalysisAttendance[];
  projections: StudentProjection[];
  evidence: DatasetEvidence;
}
```

Campos mínimos de `AnalysisScore`:

- `carnet`, `evaluation_id`, `partial`;
- `pct: number | null`;
- `missing_reason: 'not_recorded' | 'absent' | 'withdrawn' | 'label' | 'max_unknown' | 'out_of_range' | 'all_zero' | 'not_applied'`;
- `max_source`, `max_score`, `weight`.

Campos mínimos de `AnalysisProfile`:

- `ordinary_pct`, `exam_pct`, `context_gap`;
- `mean_pct`, `sd_pct`, `range_pct`;
- `evaluations_used`, `ordinary_count`, `coverage`;
- `partial_percentile`, `final_percentile`, `partial_top`, `final_top`.

`DatasetEvidence`:

- cobertura por evaluación;
- faltantes por motivo;
- evaluaciones all-zero;
- fuentes de máximo;
- base de pesos;
- estado de cada parcial;
- cambios de roster.

## Conclusión

El catálogo es viable con el dataset canónico ya implementado:

- C1, C2, C3, C4, C5, R1, R2, R3, R4, S1, S2, S3, F1, I1 e I2 tienen datos disponibles o derivables desde `dataset`.
- R1 y cualquier exploración de asistencia siguen dependiendo de que el parcial tenga planilla de asistencia.
- La segmentación de pérdida por estudiante, el clustering automático, el análisis por ítem, la cobertura curricular y la comparación entre clases siguen fuera de alcance.

Lo que falta ya no es dato: es el **motor de evidencia** y las **capacidades de exploración**. La recomendación es implementarlos antes de la interfaz, para que cada exploración herede validaciones, exclusiones y límites en un solo lugar.
