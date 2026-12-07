# Análisis — entorno de investigación sobre datos académicos

**Estado:** diseño, sin implementación. Estos documentos son la base para decidir qué construir y qué no.

## Principio

> Análisis permite descubrir relaciones, contrastar comportamientos y examinar patrones que no son visibles al consultar estudiantes o evaluaciones individualmente.

No es una vista para mostrar más información. Es una herramienta para obtener información nueva combinando la que ya existe.

## Modelo de producto

Análisis tiene dos capas y una condición transversal.

### 1. Observaciones automáticas (entrada)

El sistema detecta relaciones, diferencias y comportamientos que merecen atención. No dicta conclusiones: sugiere preguntas. Como máximo tres observaciones visibles.

Una observación solo entra a la portada si pasa cinco filtros:

1. **Válida**: los datos alcanzan para sostenerla.
2. **Relevante**: importa en la fase actual (P1, P2 o final).
3. **No obvia**: no es algo que Resumen ya respondió.
4. **Abrible**: conduce a una pregunta concreta.
5. **No duplicada**: no repite otra vista.

### 2. Exploración guiada (identidad)

El docente elige una pregunta, no un tipo de gráfico. El sistema selecciona la representación adecuada y muestra la evidencia.

Movimientos permitidos:

- **Comparar**: A vs B (parciales, evaluaciones, contextos, segmentos).
- **Relacionar**: X con Y (asistencia/rendimiento, evaluación/evaluación, consistencia/nivel).
- **Segmentar**: regiones del grupo (nivel, consistencia, contexto, cobertura).
- **Seguir**: cambios entre períodos (movilidad, persistencia).
- **Inspeccionar**: casos que se alejan del patrón.

### 3. Evidencia y contexto (transversal)

Cada resultado lleva su propio contrato de evidencia: datos usados, transformaciones, estudiantes incluidos/excluidos, integridad, comparabilidad, soporte estadístico y limitaciones. La confianza pertenece al resultado, no al grupo completo.

## Decisiones de arquitectura

| ID | Decisión |
| --- | --- |
| D-001 | La exploración es la identidad; el diagnóstico automático es la puerta de entrada. |
| D-002 | Observaciones y exploraciones usan las mismas capacidades analíticas. |
| D-003 | La evidencia se evalúa por resultado, con tres dimensiones: integridad, comparabilidad y soporte. |
| D-004 | No hay un umbral global de `n`; cada operación define sus requisitos. |
| D-005 | No se imponen perfiles cerrados: se definen dimensiones y emergen regiones. |
| D-006 | La distribución base y la proyección individual no se repiten: Análisis compara y relaciona. |
| D-007 | Ninguna funcionalidad se implementa si los datos no pueden sostenerla. |
| D-008 | Cada exploración es una unidad funcional declarativa: entradas, requisitos, operación, resultado y evidencia. |
| D-009 | El frontend no debe acumular condiciones por gráfico; el runner ejecuta definiciones del catálogo. |
| D-010 | La calidad del dato contextualiza toda la vista; no compite como una tarjeta más. |

## Estado de implementación

| Componente | Estado |
| --- | --- |
| Regla all-zero en consistencia, alineación y compuesto ordinario | Implementada en `backend/src/domain/analytics/evaluation.rs`. |
| Dataset canónico por clase | Implementado v0 en `backend/src/domain/analytics/dataset.rs`, expuesto en `ClassDetail.dataset`. |
| Contrato TypeScript del dataset | Agregado en `frontend/src/features/classes/contracts/analysisDataset.ts`. |
| Motor de evidencia | Documentado; no implementado. |
| Catálogo de exploraciones | Documentado v0. |
| Capacidades y runner | Documentados; no implementados. |
| Interfaz de Análisis | No iniciada. |

## Documentos

| Documento | Contenido |
| --- | --- |
| [evidence-model.md](./evidence-model.md) | Dimensiones, estados, requisitos por operación y contrato de resultado. |
| [exploration-catalog.md](./exploration-catalog.md) | 15 exploraciones concretas, agrupadas por movimiento, con variables, operaciones, visuales, requisitos y límites. |
| [data-feasibility.md](./data-feasibility.md) | Contraste del catálogo con los datos reales del backend: disponible, derivable, requiere extensión o no disponible. |
| [capability-architecture.md](./capability-architecture.md) | Dataset canónico, capacidades reutilizables, runner, observaciones automáticas y secuencia de implementación. |

## Fuera de alcance

- Análisis por ítem o pregunta.
- Cobertura curricular, temas o resultados de aprendizaje.
- Comparación entre clases o cohortes históricas.
- Predicción del rendimiento.
- Conclusiones causales.
- Un BI genérico, un editor de consultas o una galería de tipos de gráfico.
- Perfiles psicológicos o etiquetas valorativas de estudiantes.

## Siguiente paso

1. Validar el catálogo y la matriz de factibilidad.
2. Cerrar el contrato de evidencia v0.
3. Definir el dataset canónico y la arquitectura de capacidades.
4. Diseñar el modelo de interacción y la arquitectura visual.
5. Implementar por capas, empezando por el dataset y las capacidades puras.
