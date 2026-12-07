# Arquitectura de capacidades

**Estado:** propuesta v0. No implementada.

## Objetivo

Evitar que Análisis sea una colección de componentes con condiciones específicas por gráfico. Cada exploración debe ser una unidad funcional declarativa que se ejecuta con un runner común.

La misma capacidad debe alimentar:

- una observación automática;
- una exploración iniciada por el docente;
- una exploración derivada con otros parámetros.

## Capas

```text
ClassDetail
   │
   ▼
AnalysisDataset            ← normalización, emparejamiento, faltantes, evidencia
   │
   ├── Capabilities        ← distribuciones, comparaciones, asociaciones, segmentos, transiciones, perfiles
   │        │
   │        ├── ExplorationDefinition (catálogo)
   │        └── ObservationDefinition (portada)
   │
   ▼
ExplorationRunner          ← valida requisitos, ejecuta, devuelve data + evidence
   │
   ▼
Renderers por tipo visual  ← no conocen la exploración, solo el resultado y la evidencia
```

## 1. Dataset canónico

El dataset es la única puerta de entrada de las capacidades. Ninguna capacidad debería leer `GradeValue` directamente.

```ts
interface AnalysisDataset {
  classId: number;
  phase: 'partial1' | 'partial2' | 'final';

  roster: AnalysisStudent[];
  evaluations: AnalysisEvaluation[];
  partials: Record<1 | 2, AnalysisPartial>;

  scores: AnalysisScore[];
  profiles: AnalysisProfile[];
  attendance: AnalysisAttendance[];
  projections: StudentProjection[];

  evidence: DatasetEvidence;
}

interface AnalysisStudent {
  carnet: string;
  name: string;
  program: string | null;
}

interface AnalysisEvaluation {
  id: string;
  name: string;
  position: number;
  partial: 1 | 2;
  kind: 'ordinary' | 'exam';
  role: 'instrument' | 'component';
  maxScore: number | null;
  maxSource: 'fraction' | 'weight' | 'observed' | 'unknown';
  weight: number;
  weightBasis: 'official' | 'max_score' | 'equal';
  applied: boolean;
  allZero: boolean;
  coverage: number;
}

interface AnalysisScore {
  carnet: string;
  evaluationId: string;
  partial: 1 | 2;
  pct: number | null;
  missingReason:
    | 'not_recorded'
    | 'absent'
    | 'withdrawn'
    | 'label'
    | 'max_unknown'
    | 'out_of_range'
    | 'all_zero'
    | 'not_applied'
    | null;
}

interface AnalysisProfile {
  carnet: string;
  ordinaryPct: number | null;
  examPct: number | null;
  contextGap: number | null;
  meanPct: number | null;
  sdPct: number | null;
  rangePct: number | null;
  evaluationsUsed: number;
  ordinaryCount: number;
  coverage: number;
  partialPercentile: Record<1 | 2, number | null>;
  finalPercentile: number | null;
  partialTop: Record<1 | 2, number | null>;
  finalTop: number | null;
}
```

### Reglas del builder

- Normalizar con las mismas reglas que el backend: fracción por `obtained/total`; numérico por `value/max_score`; ignorar etiquetas, retirados, ausentes y sin registrar.
- No convertir un dato faltante en 0.
- Excluir all-zero de las capacidades de comportamiento y del `ordinaryPct`; si el backend actual los incluye, alinear la regla antes de exponer el dataset.
- Marcar `max_unknown`, `out_of_range` y `all_zero` como motivos, no como valores.
- Emparejar por carnet normalizado.
- Calcular `ordinaryPct` con la misma ponderación que la alineación del backend.
- Calcular `contextGap` solo si existen `ordinaryPct` y `examPct`.
- Calcular cobertura sobre evaluaciones aplicadas, no sobre el total planificado.

### Dónde construir el dataset

Implementado en backend: `backend/src/domain/analytics/dataset.rs` construye el dataset desde el mismo `EvaluationContext` que ya calcula la analítica y lo expone en `ClassDetail.dataset`. El frontend consume `AnalysisDataset` desde `contracts/analysisDataset.ts`; no reconstruye `GradeValue`.

La alternativa de un builder en frontend queda descartada para la versión actual porque duplicaría la normalización y podría divergir en fracciones heterogéneas, máximos inferidos y all-zero.

## 2. Capacidades

Las capacidades son funciones puras, sin React, rutas ni Tailwind.

| Capacidad | Entrada | Salida |
| --- | --- | --- |
| `distribution` | valores + unidad + filtros | resumen, cuantiles, bins, casos |
| `pairedCompare` | pares A/B + unidad | distribución de diferencias, casos, exclusiones |
| `associate` | pares X/Y + método | estimación descriptiva, dispersión, casos |
| `lossContribution` | evaluaciones + concentración | contribución, share, sensibilidad |
| `coherence` | evaluaciones + alineación | ranking, banderas, intervalos |
| `segment` | dimensión + variable + mínimo | segmentos, tamaños, distribuciones |
| `transition` | banda P1/P2 + pares | matriz, persistencia, casos |
| `profileDistance` | dos perfiles + evaluaciones compartidas | distancia, contribuciones, cobertura |
| `projectionBuckets` | proyecciones + escala | distribución de exigencia, conteos |
| `outlierScan` | resultado de otra capacidad + métrica | casos atípicos, distancia |
| `datasetEvidence` | dataset | cobertura, faltantes, banderas |

Cada capacidad devuelve `AnalysisResult<T>` con `data` y `evidence`.

## 3. Definición de exploración

```ts
type Movement = 'compare' | 'relate' | 'segment' | 'follow' | 'inspect';

interface ExplorationDefinition<I, O> {
  id: string;
  movement: Movement;
  question: string;
  capability: CapabilityId;
  inputSchema: InputSchema<I>;
  defaults: Partial<I>;
  requirements: Requirement[];
  run: (dataset: AnalysisDataset, input: I) => AnalysisResult<O>;
  visual: VisualKind;
  observation?: ObservationRule<O>;
}
```

La definición no contiene JSX. El renderer recibe el `data`, el `evidence` y el `visual`.

### Ejemplo: C5

```ts
const lossContribution: ExplorationDefinition<LossInput, LossResult> = {
  id: 'compare.loss-contribution',
  movement: 'compare',
  question: '¿Qué evaluaciones contribuyen más a la pérdida del parcial?',
  capability: 'lossContribution',
  inputSchema: lossInputSchema,
  defaults: { partial: 1, includeComponents: false },
  requirements: ['evaluations_applied', 'concentration_available'],
  run: (dataset, input) => lossContributionCapability(dataset, input),
  visual: 'loss-bars',
  observation: {
    id: 'OBS-01',
    when: (result) => topTwoShare(result) >= 0.4 && result.evidence.state !== 'limited',
    build: (result) => ({
      title: `Dos evaluaciones concentran ${pct(topTwoShare(result))} de la pérdida`,
      evidence: result.evidence,
      explore: { id: 'compare.loss-contribution', input: result.input },
    }),
  },
};
```

## 4. Runner

```ts
interface ExplorationRequest<I> {
  definitionId: string;
  input: I;
}

interface ExplorationRun<O> {
  definitionId: string;
  input: I;
  result: AnalysisResult<O>;
  status: 'ok' | 'limited' | 'not_available' | 'error';
  reasons: string[];
}

function runExploration<I, O>(
  dataset: AnalysisDataset,
  definition: ExplorationDefinition<I, O>,
  input: I,
): ExplorationRun<O> {
  // 1. validar requisitos
  // 2. normalizar input
  // 3. ejecutar capacidad
  // 4. componer evidencia
  // 5. devolver resultado
}
```

El runner es el único lugar que decide si una exploración se puede ejecutar. Los componentes no repiten validaciones.

## 5. Observaciones automáticas

Una observación es una exploración con parámetros fijos y una regla de interés.

```ts
interface ObservationDefinition<O> {
  id: string;
  explorationId: string;
  preset: unknown;
  when: (result: AnalysisResult<O>) => boolean;
  rank: (result: AnalysisResult<O>) => number;
  build: (result: AnalysisResult<O>) => Observation;
}
```

Ventajas:

- no hay un motor de hallazgos separado;
- la observación y la exploración comparten evidencia y límites;
- si el docente abre la observación, ve exactamente la misma capacidad con los mismos parámetros;
- agregar una observación no requiere un componente nuevo.

Reglas de la portada:

- máximo 3 observaciones;
- si la evidencia del dataset es `limited`, la primera observación es “La lectura es limitada”;
- una observación con evidencia `limited` no se muestra como conclusión;
- cada observación enlaza a su exploración;
- no se muestran observaciones que dupliquen Resumen.

## 6. Renderers

Los renderers se eligen por `VisualKind`, no por exploración:

| VisualKind | Uso |
| --- | --- |
| `distribution-compare` | C1, C2, C4, R1 |
| `loss-bars` | C5 |
| `ranked-intervals` | R4 |
| `scatter` | R1, R2, R3 |
| `dumbbell` | C3 |
| `behavior-map` | S3 |
| `profile-strips` | S1, S2, I2 |
| `transition-matrix` | F1 |
| `projection-ladder` | Cierre |
| `case-list` | I1 |

Un renderer debe:

- mostrar la unidad y el `n` usado;
- mostrar el estado de evidencia;
- permitir abrir un caso;
- tener una versión textual/tabular accesible;
- no decidir la interpretación por su cuenta.

## 7. Frontera backend / frontend

| Responsabilidad | Backend | Frontend |
| --- | --- | --- |
| Normalización de notas | Autoridad | Consume dataset |
| Compuesto ordinario / brecha | Autoridad | Consume dataset |
| Concentración, alineación, consistencia, proyección | Autoridad | Consume analytics |
| Evidencia por operación | Provee métricas base | Compone y valida requisitos |
| Segmentación, perfiles, transiciones | No | Capacidades puras |
| Observaciones automáticas | No | Reglas sobre capacidades |
| Renderizado | No | Renderers por VisualKind |

Si el dataset se construye en el frontend, debe ser un módulo puro con pruebas contra fixtures del backend. Si se construye en el backend, el frontend no debe renormalizar.

## 8. Secuencia de implementación

1. **Dataset canónico** con pruebas de normalización, faltantes, all-zero y emparejamiento.
2. **Motor de evidencia** con las tres dimensiones y los requisitos por operación.
3. **Capacidades núcleo**: `distribution`, `pairedCompare`, `lossContribution`, `coherence`, `transition`, `profileDistance`.
4. **Catálogo v1**: C5, R4, C1, F1, S1, S3, S2.
5. **Observaciones v1**: OBS-01, OBS-03, OBS-02, OBS-04, OBS-05, OBS-07.
6. **Runner + renderers** mínimos.
7. **Segunda pasada**: C2, C3 por estudiante, R1, R2, R3, C4, I1, I2.

## 9. Criterios de aceptación

- Ninguna exploración lee `GradeValue` directamente.
- Ninguna exploración implementa su propia validación de `n` o cobertura.
- Agregar una exploración nueva solo requiere una definición y, si hace falta, una capacidad; no un componente nuevo.
- Toda observación puede abrir su exploración con los mismos parámetros.
- Todo resultado declara `n`, inclusiones, exclusiones, transformaciones, límites y estado de evidencia.
- Si la evidencia es `limited`, no se muestra una conclusión visual.
- Un cambio en la normalización se hace en un solo lugar.

## 10. Antipatrones

- Un componente por exploración.
- Un `if` por gráfico dentro de `AnalysisPage`.
- Un motor de hallazgos con reglas duplicadas.
- Un umbral global de `n` escondido en un componente.
- Una matriz de correlaciones como pantalla principal.
- Una tabla de proyección individual repetida.
- Una tarjeta de calidad que compite con los resultados.
- Una visualización que no puede explicar de dónde salen sus datos.
