# Catálogo de exploraciones

**Estado:** v0. Cada entrada es una unidad funcional, no una pantalla.

## Contrato de una exploración

Toda exploración declara:

- **ID y movimiento**: comparar, relacionar, segmentar, seguir o inspeccionar.
- **Pregunta docente**: la pregunta que el docente reconoce.
- **Capacidad**: la operación analítica reutilizable.
- **Variables**: qué datos entran.
- **Operación**: qué transformación se aplica.
- **Resultado**: qué devuelve.
- **Visual**: la representación adecuada; el docente no la elige.
- **Requisitos**: lo que debe existir para ejecutarla.
- **Evidencia**: dimensiones y controles del [modelo de evidencia](./evidence-model.md).
- **Límites**: lo que el resultado no dice.
- **Datos**: disponible, derivable, requiere extensión o no disponible.
- **Observación automática**: si puede alimentar la portada y con qué condición.

## Resumen

| ID | Movimiento | Pregunta | Prioridad | Datos |
| --- | --- | --- | --- | --- |
| C1 | Comparar | ¿Cómo cambió el grupo entre parciales? | Alta | Disponible |
| C2 | Comparar | ¿Cómo se comparan dos evaluaciones? | Media | Disponible |
| C3 | Comparar | ¿Cómo cambia el desempeño entre ordinario y examen? | Alta | Disponible |
| C4 | Comparar | ¿Cómo se comparan dos segmentos del grupo? | Media | Disponible |
| C5 | Comparar | ¿Qué evaluaciones contribuyen más a la pérdida? | Alta | Disponible |
| R1 | Relacionar | ¿Existe relación entre asistencia y rendimiento? | Media | Disponible en parciales con asistencia |
| R2 | Relacionar | ¿Los resultados de dos evaluaciones están asociados? | Media | Disponible |
| R3 | Relacionar | ¿La consistencia está relacionada con el nivel? | Media | Disponible |
| R4 | Relacionar | ¿Qué evaluaciones se comportan de forma atípica? | Alta | Disponible |
| S1 | Segmentar | ¿Qué estudiantes tienen resultados similares? | Media | Disponible |
| S2 | Segmentar | ¿Quiénes logran lo mismo por caminos distintos? | Alta | Disponible |
| S3 | Segmentar | ¿Qué combinaciones de nivel, consistencia y contexto existen? | Alta | Disponible |
| F1 | Seguir | ¿Quiénes cambiaron de banda y quiénes mantuvieron dificultades? | Alta | Disponible |
| I1 | Inspeccionar | ¿Qué estudiantes se alejan del comportamiento general? | Media | Depende de la exploración |
| I2 | Inspeccionar | ¿Qué evaluaciones explican la diferencia entre dos estudiantes? | Alta | Disponible |

---

## Comparar

### C1 · ¿Cómo cambió el grupo entre parciales?

- **Movimiento:** Comparar.
- **Capacidad:** comparación de distribuciones emparejadas.
- **Pregunta:** ¿El grupo mejoró, empeoró o se mantuvo entre el primer y el segundo parcial?
- **Variables:** `np_points` de P1 y P2 (0–100), emparejado por carnet; `final_grade` cuando exista.
- **Operación:** comparar distribuciones y cuantiles (mediana, Q1, Q3); calcular cambio por estudiante; separar roster estable de altas/bajas.
- **Resultado:** distribuciones, `n` emparejado, cambio de mediana y cuantiles, estudiantes sin datos en alguno de los dos.
- **Visual:** dot plot emparejado o caja + pendiente de cuantiles. No una barra de promedios.
- **Requisitos:** ambos parciales existen; al menos 5 estudiantes emparejados; estado de cada parcial.
- **Evidencia:** tasa de emparejamiento; parcial abierto/cerrado; cambios de roster; NP oficial vs calculada; contenido y pesos distintos.
- **Límites:** los parciales no miden necesariamente lo mismo; un parcial abierto no es comparable como cierre; no es un efecto causal de una intervención.
- **Datos:** disponible.
- **Observación automática:** si la mediana cambia ≥5 pts y el emparejamiento es ≥80%, “El grupo cambió X pts entre parciales”. Si el parcial está abierto, la observación es provisional.

### C2 · ¿Cómo se comparan dos evaluaciones?

- **Movimiento:** Comparar.
- **Capacidad:** comparación de distribuciones emparejadas.
- **Pregunta:** ¿Una evaluación fue más exigente o produjo resultados distintos que otra?
- **Variables:** `score_pct` de dos evaluaciones seleccionadas; estudiantes emparejados.
- **Operación:** comparar distribuciones y brecha por estudiante; cambios de orden; cobertura de cada evaluación.
- **Resultado:** distribuciones, `n` emparejado, brecha mediana, estudiantes que cambian de orden, faltantes.
- **Visual:** dot plot emparejado; dispersión; distribución de brechas.
- **Requisitos:** ambas evaluaciones aplicadas; máximo conocido o inferido declarado; cobertura suficiente.
- **Evidencia:** fuente del máximo; cobertura; techo/suelo; pesos; normalización.
- **Límites:** contenido y peso distintos; máximo inferido; all-zero; una evaluación puede ser difícil por diseño, no por aprendizaje.
- **Datos:** disponible en `dataset.scores`.
- **Observación automática:** si la brecha mediana es ≥15 pts y la evidencia es sólida, “La evaluación X está N pts por debajo de Y”. Si no, no se muestra.

### C3 · ¿Cómo cambia el desempeño entre trabajo ordinario y examen?

- **Movimiento:** Comparar.
- **Capacidad:** comparación de contextos emparejados.
- **Pregunta:** ¿El grupo rinde distinto en el examen que en el trabajo ordinario?
- **Variables:** `ordinary_pct` (compuesto ponderado de evaluaciones ordinarias), `exam_pct`, `context_gap = ordinary_pct - exam_pct`.
- **Operación:** comparación emparejada; distribución de brechas; casos con mayor diferencia; cobertura.
- **Resultado:** `n` emparejado, brecha mediana, distribución, estudiantes con mayor brecha, faltantes.
- **Visual:** dumbbell/slope por estudiante + distribución de brechas.
- **Requisitos:** examen como instrumento con notas por estudiante o agregado oficial; compuesto ordinario; emparejamiento.
- **Evidencia:** fuente del examen (`evaluation`, `aggregate`, `both`); cobertura; definición del compuesto ordinario; pesos; máximo.
- **Límites:** el examen y el ordinario pueden cubrir contenidos distintos; un examen agregado no permite comparación por estudiante; no demuestra causa.
- **Datos:** disponible por estudiante en `dataset.profiles` (`ordinary_pct`, `exam_pct`, `context_gap`).
- **Observación automática:** si `|gap| >= 8` y la evidencia no es limitada, “El examen está N pts por debajo/encima del trabajo ordinario”. Es una de las observaciones núcleo.

### C4 · ¿Cómo se comparan dos segmentos del grupo?

- **Movimiento:** Comparar.
- **Capacidad:** comparación de distribuciones independientes.
- **Pregunta:** ¿Dos grupos de estudiantes tienen distribuciones distintas?
- **Variables:** variable de resultado (`score_pct`, `np_points`, `final_grade`) y dimensión de segmento (asistencia, nivel, cobertura, programa).
- **Operación:** comparar distribuciones, medianas y cuantiles; reportar tamaños; evitar segmentos pequeños.
- **Resultado:** distribuciones por segmento, `n`, diferencias, casos.
- **Visual:** small multiples o dot plot por segmento.
- **Requisitos:** segmento definido; mínimo 5 por segmento; cobertura.
- **Evidencia:** tamaño de segmento; selección; comparabilidad; confusión.
- **Límites:** los segmentos son observacionales; no son grupos experimentales; el tamaño pequeño produce diferencias inestables.
- **Datos:** disponible si el segmento se deriva de campos existentes.
- **Observación automática:** solo si ambos segmentos tienen ≥5 estudiantes y la diferencia es grande; no es una observación por defecto.

### C5 · ¿Qué evaluaciones contribuyen más a la pérdida del parcial?

- **Movimiento:** Comparar.
- **Capacidad:** descomposición de la pérdida.
- **Pregunta:** ¿Dónde se concentran los puntos que el grupo dejó de ganar?
- **Variables:** `lost_points`, `share`, `deficit_pct`, `weight`, `role`, `all_zero`.
- **Operación:** ordenar evaluaciones por contribución a la pérdida; excluir componentes; separar all-zero; mostrar sensibilidad a pesos y composición.
- **Resultado:** contribución por evaluación, puntos perdidos, participación, promedio, `n`, banderas de calidad.
- **Visual:** barras horizontales de contribución, con el examen y los componentes separados.
- **Requisitos:** concentración calculada; pesos; roster; evaluaciones aplicadas.
- **Evidencia:** validez de concentración; base de pesos; cobertura; all-zero; componentes excluidos.
- **Límites:** las evaluaciones tienen escalas y funciones distintas; la pérdida no es comparable sin normalizar; los pesos cambian el orden; no dice qué enseñanza falló.
- **Datos:** disponible.
- **Observación automática:** si las dos primeras evaluaciones concentran ≥40% de la pérdida y la evidencia es sólida/provisional, “Dos evaluaciones concentran X% de la pérdida”. Es una observación núcleo.

---

## Relacionar

### R1 · ¿Existe relación entre asistencia y rendimiento?

- **Movimiento:** Relacionar.
- **Capacidad:** asociación entre variables + cuadrantes.
- **Pregunta:** ¿La asistencia se relaciona con el resultado académico?
- **Variables:** `attendance_pct` del parcial o combinada; `np_points` o `final_grade`.
- **Operación:** dispersión; cuadrantes con umbrales 80% de asistencia y 70 pts; asociación descriptiva; casos en cada cuadrante.
- **Resultado:** `n` emparejado, cuadrantes, asociación, casos, cobertura.
- **Visual:** dispersión con líneas de referencia + cuatro cuadrantes con conteos.
- **Requisitos:** asistencia y notas en la misma fase; emparejamiento; cobertura de asistencia.
- **Evidencia:** emparejamiento; `n`; cobertura; rango; faltantes; no causalidad.
- **Límites:** la asistencia no es una intervención; puede haber confusión; la justificación no cuenta como presente; no demuestra causa.
- **Datos:** disponible en parciales con asistencia; P2 puede no tenerla.
- **Observación automática:** si un cuadrante está sobrerrepresentado (por ejemplo, ≥25% con asistencia ≥80% y nota <70), “N estudiantes asisten pero rinden por debajo del umbral”. No se muestra la correlación sola.

### R2 · ¿Los resultados de dos evaluaciones están asociados?

- **Movimiento:** Relacionar.
- **Capacidad:** asociación entre dos evaluaciones.
- **Pregunta:** ¿Quienes rinden bien en una evaluación también rinden bien en otra?
- **Variables:** `score_pct` de dos evaluaciones; estudiantes emparejados.
- **Operación:** dispersión; asociación de rango; cambios de orden; cobertura.
- **Resultado:** `n`, asociación, dispersión, estudiantes que cambian de orden.
- **Visual:** dispersión con tendencia; lista de cambios de orden.
- **Requisitos:** ambas evaluaciones aplicadas; máximo conocido; emparejamiento.
- **Evidencia:** `n`; rango; techo/suelo; contenido compartido; faltantes.
- **Límites:** asociación no es causalidad; dos evaluaciones pueden compartir dificultad; `n` pequeño.
- **Datos:** disponible en `dataset.scores`.
- **Observación automática:** no por defecto; se usa para investigar una hipótesis.

### R3 · ¿La consistencia está relacionada con el nivel de rendimiento?

- **Movimiento:** Relacionar.
- **Capacidad:** asociación entre dispersión y nivel.
- **Pregunta:** ¿Los estudiantes con mejor nivel son también más consistentes?
- **Variables:** `consistency_sd` o `range_pct`, `mean_pct` por estudiante.
- **Operación:** dispersión; regiones; asociación descriptiva; casos atípicos.
- **Resultado:** `n`, dispersión, regiones, casos.
- **Visual:** dispersión (x = nivel, y = consistencia) con líneas de referencia.
- **Requisitos:** al menos 3 evaluaciones ordinarias por estudiante; cobertura; sin all-zero.
- **Evidencia:** evaluaciones usadas; cobertura; techo/suelo; `n`.
- **Límites:** la desviación depende del número de evaluaciones; no es una medida de calidad; no es causal.
- **Datos:** disponible.
- **Observación automática:** opcional; si emerge una región clara, “N estudiantes combinan nivel alto y alta variabilidad”.

### R4 · ¿Qué evaluaciones se comportan de forma atípica?

- **Movimiento:** Relacionar.
- **Capacidad:** coherencia de evaluaciones.
- **Pregunta:** ¿Hay evaluaciones que ordenan a los estudiantes de forma distinta al resto del curso?
- **Variables:** `alignment.rho` con el compuesto ordinario restante, `coverage`, `at_max_pct`, `at_min_pct`, `missingness`, `weight`.
- **Operación:** ranking de alineación; banderas de techo/suelo, cobertura, faltantes y sensibilidad; intervalos.
- **Resultado:** evaluaciones ordenadas por alineación, con validez y notas.
- **Visual:** dot/bar ranking con intervalos; small multiples; banderas.
- **Requisitos:** alineación calculada; `n >= 15`; cobertura; referencia definida.
- **Evidencia:** validez de alineación; IC; leave-one-out; faltantes; `n`.
- **Límites:** alineación estadística no es alineación curricular; una evaluación puede medir algo distinto a propósito; `n` pequeño.
- **Datos:** disponible.
- **Observación automática:** si `rho < 0.1` o negativa, o techo/suelo ≥50%, “La evaluación X se comporta distinto al resto”. Es una observación núcleo.

---

## Segmentar

### S1 · ¿Qué estudiantes tienen resultados similares?

- **Movimiento:** Segmentar.
- **Capacidad:** selección por resultado + perfiles.
- **Pregunta:** ¿Quiénes comparten un resultado global o de parcial?
- **Variables:** `final_grade`, `np_points` o percentil; perfil por evaluación.
- **Operación:** seleccionar una banda o rango; listar estudiantes; mostrar cobertura del perfil.
- **Resultado:** estudiantes del rango, perfiles, cobertura, casos.
- **Visual:** selector de banda + tiras de perfil; lista de casos.
- **Requisitos:** resultado disponible; perfil con evaluaciones; cobertura.
- **Evidencia:** rango; `n`; cobertura del perfil.
- **Límites:** mismo resultado no significa mismo recorrido; los bordes de la banda son arbitrarios.
- **Datos:** disponible.
- **Observación automática:** no; es una exploración de entrada.

### S2 · ¿Quiénes logran lo mismo por caminos distintos?

- **Movimiento:** Segmentar / Inspeccionar.
- **Capacidad:** comparación de perfiles.
- **Pregunta:** ¿Qué estudiantes con resultados similares tienen recorridos opuestos?
- **Variables:** perfil de `score_pct` por evaluación; resultado global; distancia entre perfiles; `context_gap` si existe.
- **Operación:** dentro de una banda de resultado, calcular distancia entre perfiles; seleccionar pares contrastantes; identificar evaluaciones que explican la diferencia.
- **Resultado:** pares o grupos, perfiles, distancia, contribución por evaluación.
- **Visual:** dos o tres tiras de perfil comparadas; barras de diferencia por evaluación.
- **Requisitos:** al menos 4 evaluaciones compartidas; cobertura ≥60% en cada perfil; máximo conocido.
- **Evidencia:** evaluaciones compartidas; cobertura; métrica de distancia; `n`.
- **Límites:** la distancia es descriptiva; no implica que un recorrido sea mejor; `n` pequeño; no causalidad.
- **Datos:** disponible: perfiles y `context_gap` en `dataset`.
- **Observación automática:** si existe un par dentro de la misma banda con distancia alta y perfiles completos, “Dos estudiantes con 78 tienen recorridos opuestos”. Es la observación diferenciadora.

### S3 · ¿Qué combinaciones de nivel, consistencia y contexto existen?

- **Movimiento:** Segmentar.
- **Capacidad:** espacio de comportamiento.
- **Pregunta:** ¿Qué regiones de comportamiento aparecen al cruzar nivel, consistencia, contexto y cobertura?
- **Variables:** `mean_pct`, `consistency_sd`/`range`, `context_gap`, `coverage`, tendencia P1→P2.
- **Operación:** mapa 2D (nivel vs consistencia; color = brecha de contexto; tamaño = cobertura) o coordenadas paralelas; regiones seleccionables.
- **Resultado:** puntos por estudiante, regiones, conteos, casos.
- **Visual:** mapa de comportamiento; regiones, no etiquetas fijas.
- **Requisitos:** consistencia; contexto; cobertura; `n` suficiente.
- **Evidencia:** cobertura; dimensiones; umbrales; `n`.
- **Límites:** los umbrales son convencionales; las dimensiones no son independientes; no es clustering; no es un diagnóstico.
- **Datos:** disponible: nivel, consistencia, cobertura y `context_gap` en `dataset`.
- **Observación automática:** si una región es grande y distinta, “N estudiantes combinan X”. No se muestran etiquetas si no hay una región clara.

---

## Seguir

### F1 · ¿Quiénes cambiaron de banda y quiénes mantuvieron dificultades?

- **Movimiento:** Seguir.
- **Capacidad:** transición entre períodos.
- **Pregunta:** ¿El grupo mejoró, empeoró o mantuvo sus dificultades entre parciales?
- **Variables:** bandas de resultado en P1 y P2 (puntos o percentiles); estudiantes emparejados.
- **Operación:** matriz de transición; persistencia; conteos; casos.
- **Resultado:** matriz, `n` emparejado, persistencia, estudiantes que cambiaron.
- **Visual:** matriz de transición o alluvial; lista de casos.
- **Requisitos:** ambos parciales; emparejamiento; bandas definidas; comparabilidad.
- **Evidencia:** pares; celdas esperadas; parcial abierto; contenido/pesos.
- **Límites:** los bordes de banda importan; contenido distinto; regresión a la media; no causalidad.
- **Datos:** disponible.
- **Observación automática:** si una proporción relevante desciende o persiste en dificultad, “N estudiantes bajaron de banda / mantuvieron dificultades”. Provisional si P2 está abierto.

---

## Inspeccionar

### I1 · ¿Qué estudiantes se alejan del comportamiento general?

- **Movimiento:** Inspeccionar.
- **Capacidad:** detección de casos atípicos.
- **Pregunta:** ¿Quiénes se salen del patrón de su grupo o de su propia trayectoria?
- **Variables:** dimensiones de la exploración activa; distancia robusta o visual.
- **Operación:** calcular distancia al patrón (MAD o distancia al perfil típico); listar casos; permitir abrir el perfil.
- **Resultado:** casos, distancia, contexto, cobertura.
- **Visual:** puntos resaltados en el mapa/dispersión; tiras de perfil.
- **Requisitos:** datos suficientes; métrica declarada; `n`.
- **Evidencia:** métrica; `n`; calidad del dato.
- **Límites:** un outlier puede ser un error de carga; la métrica es una convención; no es un diagnóstico.
- **Datos:** depende de la exploración; no es una exploración independiente de datos.
- **Observación automática:** no; es una acción dentro de otra exploración.

### I2 · ¿Qué evaluaciones explican la diferencia entre dos estudiantes?

- **Movimiento:** Inspeccionar.
- **Capacidad:** diferencia de perfiles.
- **Pregunta:** ¿En qué evaluaciones dos estudiantes con resultados similares se separan?
- **Variables:** perfiles de dos estudiantes; evaluaciones compartidas.
- **Operación:** diferencia por evaluación; contribución a la distancia; ordenar por magnitud.
- **Resultado:** evaluaciones compartidas, diferencias, contribución, cobertura.
- **Visual:** tiras de perfil emparejadas; barras de diferencia.
- **Requisitos:** ambos perfiles; al menos 4 evaluaciones compartidas; máximo conocido.
- **Evidencia:** evaluaciones compartidas; cobertura; escala.
- **Límites:** descriptivo; no explica causa; puede haber evaluaciones faltantes.
- **Datos:** disponible en `dataset`.
- **Observación automática:** no; es el drill-down de S2.

---

## Observaciones automáticas

Las observaciones usan las mismas capacidades del catálogo. No hay un motor separado.

| ID | Capacidad | Condición de disparo | Pregunta que abre | Prioridad |
| --- | --- | --- | --- | --- |
| OBS-01 | C5 · pérdida | Las dos mayores contribuciones suman ≥40% y la evidencia no es limitada. | ¿Qué explica la pérdida en esas evaluaciones? | Alta |
| OBS-02 | C3 · contexto | `|gap| >= 8` y la evidencia no es limitada. | ¿Qué cambia entre el trabajo ordinario y el examen? | Alta |
| OBS-03 | R4 · coherencia | `rho < 0.1` o negativa, o techo/suelo ≥50%, con evidencia suficiente. | ¿Qué mide distinto esta evaluación? | Alta |
| OBS-04 | S2 · perfiles | Existe un par en la misma banda de resultado con distancia alta y perfiles completos. | ¿Qué explica que dos estudiantes con el mismo resultado tengan recorridos distintos? | Alta |
| OBS-05 | F1 · transición | Una proporción relevante baja de banda o persiste en dificultad. | ¿Qué cambió entre parciales? | Alta |
| OBS-06 | Cierre | Hay estudiantes con exigencia >75% o imposibles, con proyección válida. | ¿Qué escenarios de cierre existen? | Media |
| OBS-07 | Evidencia del dataset | Cobertura <60%, all-zero, máximo desconocido, pesos asumidos o parcial abierto. | ¿Qué limita esta lectura? | Transversal |
| OBS-08 | R1 · asistencia | Un cuadrante está sobrerrepresentado (por ejemplo, ≥25% con asistencia alta y nota baja). | ¿La asistencia se relaciona con el rendimiento? | Media |

Reglas de la portada:

- Máximo tres observaciones visibles.
- Si OBS-07 es severa, va primero y las demás se atenúan.
- Si no hay observaciones que pasen los filtros, se muestra “No hay una señal dominante” con acceso a la exploración.
- Cada observación incluye evidencia, límites y un botón “Explorar” que abre la exploración correspondiente con parámetros precargados.

## Alcance recomendado

### Núcleo v1

- **C5** pérdida y **OBS-01**.
- **R4** coherencia y **OBS-03**.
- **C3** contexto y **OBS-02** (agregado y por estudiante).
- **S3** espacio de comportamiento (nivel, consistencia, cobertura y contexto).
- **S2** mismos resultados, distintos recorridos y **OBS-04**.
- **C1** comparación entre parciales.
- **F1** transiciones y **OBS-05**.
- **S1** resultados similares.
- **OBS-07** evidencia transversal.

### Segunda pasada

- C2 comparación de evaluaciones.
- C4 comparación de segmentos.
- R1 asistencia y rendimiento.
- R2 asociación entre evaluaciones.
- R3 consistencia y nivel.
- I1 outliers como acción de S3.
- I2 diferencia de perfiles como drill-down de S2.

### No incluir en v1

- Análisis por ítem.
- Cobertura curricular o temas.
- Comparación entre clases.
- Predicción.
- Clustering automático.
- Matriz completa de correlaciones como pantalla principal.
- Tabla de proyección individual duplicada.

## Lo que el catálogo evita

- Una exploración por gráfico.
- Una pantalla por capacidad.
- Un motor de hallazgos separado del de exploración.
- Condiciones de negocio dispersas en componentes.
- Conclusiones que los datos no pueden sostener.
- Secciones que repiten Resumen, Estudiantes o Evaluaciones.
