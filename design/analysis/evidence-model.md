# Modelo de evidencia

**Estado:** v0 para discusión. Los umbrales son propuestas calibrables, no reglas estadísticas definitivas.

## Por qué un modelo por operación

Un umbral global de `n` no describe la suficiencia de un análisis. No es lo mismo:

- comparar dos evaluaciones con 20 estudiantes emparejados;
- correlacionar dos variables con 20 casos pero con la mitad de los valores en el techo;
- segmentar un grupo de 30 estudiantes en cinco regiones de 6;
- comparar dos parciales cuando solo 12 estudiantes tienen datos en ambos;
- comparar dos estudiantes con 4 evaluaciones compartidas.

La suficiencia depende de la operación, de la unidad de análisis y de la estructura de los datos.

## Tres dimensiones

| Dimensión | Qué evalúa | Ejemplos de fallo |
| --- | --- | --- |
| **Integridad** | ¿Tenemos los datos necesarios para la operación? | Faltan notas, el máximo es desconocido, el examen solo existe como agregado, el roster cambió, la evaluación es all-zero. |
| **Comparabilidad** | ¿Las variables representan magnitudes o contextos comparables? | Se comparan escalas distintas, pesos asumidos, contextos diferentes sin declararlo, estudiantes no emparejados, períodos con contenido distinto. |
| **Soporte** | ¿La cantidad y distribución de observaciones permiten interpretar el resultado? | `n` insuficiente para la operación, varianza cero, techo/suelo, segmentos demasiado pequeños, celdas de transición vacías. |

Las tres dimensiones se evalúan por separado. Un resultado puede ser íntegro y comparable pero tener soporte limitado; o tener buen `n` pero comparabilidad dudosa.

## Tres estados

| Estado | Significado | Consecuencia en la interfaz |
| --- | --- | --- |
| **Sólida** | Los datos cumplen los requisitos de la operación, la comparabilidad está justificada y el soporte permite interpretar el resultado. | Se muestra el resultado con sus límites declarados. |
| **Provisional** | El resultado es interpretable, pero hay faltantes, cobertura parcial, supuestos o restricciones que podrían cambiar la lectura. | Se muestra con advertencia visible y una explicación de qué lo limita. |
| **Limitada** | Los datos no permiten sostener la operación solicitada. | No se presenta una conclusión visual; se muestra qué falta y se permite inspeccionar los datos crudos. |

Estos estados **no son significancia estadística**. Una correlación puede ser estable y útil sin ser inferencial; una diferencia puede ser estadísticamente detectable y pedagógicamente irrelevante. El modelo describe la calidad de la evidencia para esta operación, no la probabilidad de una hipótesis.

## Requisitos por operación (v0)

La columna “soporte” combina cantidad y estructura. Los valores son puntos de partida; deben calibrarse con clases reales.

| Operación | Integridad | Comparabilidad | Soporte (v0) |
| --- | --- | --- | --- |
| **Distribución de un grupo** | Valores presentes; denominador conocido; all-zero excluido. | Misma escala normalizada; máximo conocido o inferido declarado. | `n >= 8` sólida; `5–7` provisional; `<5` limitada. Al menos 3 valores distintos; ningún bin >80%. |
| **Comparación emparejada** | Ambos miembros presentes; motivo de exclusión registrado. | Misma escala; mismo período o contextos declarados; mismo roster o subconjunto emparejado. | `pares >= 8` sólida; `5–7` provisional; `<5` limitada. Tasa de emparejamiento `>=80%` sólida; `60–80%` provisional; `<60%` limitada. |
| **Correlación / asociación** | Pares completos; sin varianza cero. | Variables en escalas comparables; mismo período; población declarada. | `n >= 15` sólida; `10–14` provisional; `<10` limitada. `sd` de ambas variables `>5`; techo y suelo `<50%`; cobertura `>=60%`. Si el IC incluye 0, el resultado es “no concluyente”, no “sólido”. |
| **Coherencia de evaluación** | Evaluación y referencia disponibles; sin all-zero. | Misma escala normalizada; referencia ordinaria definida; pesos declarados. | `n >= 25` sólida; `15–24` provisional; `<15` limitada. Cobertura `>=60%`; máximo conocido. |
| **Segmentación** | Cada estudiante tiene la dimensión de segmento y la variable observada. | Misma escala; definición de segmento explícita. | Cada segmento reportado `>=5`; total `>=10` sólida; `6–9` provisional. Los segmentos menores se fusionan o se muestran como casos. |
| **Transición entre períodos** | Ambos períodos presentes; estudiantes emparejados. | Bandas comparables; mismo subconjunto de roster; contenido/pesos declarados. | `pares >= 10` sólida; `6–9` provisional; `<6` limitada. Cada celda reportada con conteo esperado `>=3`; si no, se colapsan bandas. |
| **Distribución de cierre** | Proyección disponible; escala conocida. | Misma escala de puntos; fase declarada. | `estudiantes >= 10` sólida; `5–9` provisional; `<5` limitada. Parcial abierto o escala desconocida → provisional/limitada. |
| **Comparación de perfiles** | Ambos perfiles con evaluaciones compartidas. | Mismas evaluaciones; misma escala; máximo conocido. | Al menos 4 evaluaciones compartidas; cobertura de cada perfil `>=60%`; si no, limitada. |
| **Asistencia y rendimiento** | Asistencia y rendimiento emparejados; cobertura de asistencia. | Misma fase; asistencia definida como presentes/(presentes+ausentes+justificados+otros). | `pares >= 15` sólida; `10–14` provisional; `<10` limitada. Cobertura de asistencia `>=60%`; rango no restringido. |

## Contrato de resultado

Toda exploración y toda observación automática devuelven el mismo sobre:

```ts
type EvidenceState = 'solid' | 'provisional' | 'limited';

interface EvidenceDimension {
  state: EvidenceState;
  checks: Array<{
    id: string;
    label: string;
    status: 'pass' | 'warn' | 'fail';
    detail?: string;
  }>;
}

interface Evidence {
  state: EvidenceState;
  integrity: EvidenceDimension;
  comparability: EvidenceDimension;
  support: EvidenceDimension;
  used: {
    unit: 'students' | 'pairs' | 'evaluations' | 'segments' | 'transitions';
    n: number;
    included: number;
    excluded: number;
    exclusionReasons: Array<{ reason: string; count: number }>;
  };
  transforms: string[];
  caveats: string[];
  not: string[];
}

interface AnalysisResult<T> {
  data: T;
  evidence: Evidence;
}
```

### Reglas del contrato

- `state` es el peor estado de las tres dimensiones, con una excepción: un fallo de integridad o comparabilidad que impida la operación produce `limited`, no un resultado “provisional” maquillado.
- `used.n` es el número de unidades que realmente participaron, no el tamaño del roster.
- `excluded` y `exclusionReasons` son obligatorios: el docente debe poder ver a quién dejó fuera el análisis y por qué.
- `transforms` describe normalizaciones, ponderaciones, filtros, emparejamientos y agregaciones.
- `caveats` explica el efecto práctico de las limitaciones, no solo el código técnico.
- `not` declara lo que el resultado no dice: causalidad, predicción, cobertura curricular, calidad docente.

## Cómo se relaciona con el backend actual

El backend ya calcula una `Validity` por métrica (`valid`, `provisional`, `insufficient`, `not_applicable`) y notas (`MetricNote`). No la reemplazamos: la usamos como una fuente de evidencia y la complementamos con las dimensiones de la operación.

| Backend | Modelo nuevo |
| --- | --- |
| `Alignment.validity = valid` | Puede ser `solid` si la operación de coherencia cumple sus propios requisitos. |
| `Alignment.validity = provisional` | `provisional`; las notas explican por qué. |
| `Alignment.validity = insufficient/not_applicable` | `limited` o “no disponible”. |
| `Concentration.validity` | Igual lógica para la pérdida. |
| `StudentConsistency.validity` | Evidencia del perfil de un estudiante, no del grupo. |
| `ExamAnalytics.validity` | Evidencia de la brecha de contexto. |

Los umbrales existentes del backend son un buen punto de partida y ya son específicos por operación:

- concentración: `n >= 10`, cobertura `>= 60%`;
- alineación: `n >= 15` provisional, `>= 25` válida, cobertura `>= 60%`, máximo conocido, pesos no asumidos;
- consistencia: al menos 3 evaluaciones ordinarias, cobertura `>= 60%`, sin all-zero;
- examen: `n >= 10`, cobertura `>= 60%`, fuente declarada;
- proyección: referencia de percentil `>= 10`, referencia de tasas `>= 5`.

La diferencia es que el nuevo modelo evalúa **el resultado de una exploración concreta**, no solo una métrica global.

## Ejemplos de lectura

### Pérdida concentrada

- Integridad: hay evaluaciones aplicadas, pesos y puntos perdidos.
- Comparabilidad: las evaluaciones se normalizan; los componentes se excluyen; los pesos se declaran.
- Soporte: 7 evaluaciones, 25 estudiantes, cobertura 92%, sin all-zero.
- Estado: `solid`.
- Caveat: “La pérdida se calcula con pesos oficiales; si se usaran pesos iguales, el orden cambiaría en 8 pp.”

### Brecha ordinario vs examen

- Integridad: el examen existe como instrumento; hay notas por estudiante.
- Comparabilidad: examen y ordinario se normalizan a 0–100; se declara que miden contextos distintos.
- Soporte: 22 estudiantes emparejados, cobertura 88%.
- Estado: `provisional`.
- Caveat: “El examen y las prácticas no cubren necesariamente el mismo contenido; la brecha describe diferencia de contexto, no causa.”

### Mismos resultados, distintos recorridos

- Integridad: ambos estudiantes tienen al menos 4 evaluaciones compartidas.
- Comparabilidad: mismas evaluaciones, misma escala.
- Soporte: 5 evaluaciones compartidas, cobertura 83% y 100%.
- Estado: `solid` para la comparación descriptiva.
- Caveat: “La distancia entre perfiles es descriptiva; no implica que un recorrido sea mejor que otro.”

## Preguntas abiertas

1. ¿Los umbrales de soporte se calibran con las clases reales o se dejan como heurísticas declaradas?
2. ¿La cobertura se calcula sobre evaluaciones aplicadas o sobre el total planificado?
3. ¿Cómo se trata un estudiante con notas en 3 de 5 evaluaciones: se excluye, se marca o se compara con cobertura parcial?
4. ¿La comparabilidad entre parciales exige que ambos estén cerrados, o se permite con una advertencia?
5. ¿Qué operaciones requieren un intervalo de confianza y cuáles se conforman con la dispersión descriptiva?
