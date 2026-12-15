# PNA — datasets sintéticos

Cuatro cursos ficticios para probar PNA y tomar capturas sin usar datos reales.

## Importación

En cada carpeta, importar en este orden:

1. `01-P1-notas.xlsx`
2. `02-P1-asistencia.xlsx`
3. `03-P2-notas.xlsx`
4. `04-P2-asistencia.xlsx`

## Estructura 70/30

Cada parcial vale 100 puntos y replica la estructura institucional:

| Componente | Puntos | Columna |
| --- | ---: | --- |
| Trabajo ordinario (prácticas, laboratorios, proyectos…) | 60 | Evaluaciones + `ACU[60%]` |
| Evaluación docente | 10 | `CEC[10%]` |
| Examen | 30 | `Examen` + `EXA[30%]` |

Es decir, **70 % de trabajo ordinario y 30 % de examen**.

- Cuando el parcial está cerrado, el examen tiene notas y `EXA[30%]` suma al total.
- Cuando el parcial está abierto, la columna `Examen` se omite y `EXA[0%]` marca
  que los 30 puntos siguen pendientes. Por eso el resumen muestra **70/100 puntos
  registrados**, no un total arbitrario.
- `NP` es la nota parcial oficial (ordinario + CEC + examen cuando corresponde).
- `NOTA FINAL` solo aparece cuando ambos parciales están cerrados.

## Datasets

- `dataset-01-programacion`: Programación I · 24 estudiantes · P1 cerrado, P2 abierto.
- `dataset-02-bases-de-datos`: Bases de Datos · 22 estudiantes · P1 cerrado, P2 abierto.
- `dataset-03-redes`: Redes y Sistemas Distribuidos · 20 estudiantes · **ambos parciales cerrados** (nota final definitiva y `NOTA FINAL` oficial).
- `dataset-04-casos-limite`: Estructuras de Datos · 9 estudiantes · grupo pequeño con una evaluación all-zero, celdas `NP`/`NSP`, celdas vacías y una sesión de asistencia no realizada.

Puntos esperados en la tarjeta “Puntos registrados”:

| Dataset | P1 | P2 |
| --- | ---: | ---: |
| programación | 100/100 | 70/100 |
| bases de datos | 100/100 | 70/100 |
| redes | 100/100 | 100/100 |
| casos límite | 100/100 | 60/100 · la evaluación all-zero queda fuera |

El caso límite muestra 60/100 porque `Práctica 3` está en 0 para todo el grupo y
PNA la trata como “posiblemente no realizada”; los 30 puntos del examen siguen
pendientes y los otros 10 corresponden a la evaluación excluida.

Las notas se generan en una banda realista, no uniforme: la mayoría queda entre
60 y 90, con pocos casos por debajo de 60 y sin saltos bruscos entre
evaluaciones del mismo estudiante. En un parcial abierto, el `NP` está sobre los
puntos ya registrados (70), no sobre 100; por eso sus valores absolutos son
menores que los de P1.

## Regeneración

El generador vive en el repo y usa una semilla fija:

```bash
pnpm install
pnpm data:synthetic
```

Los archivos se escriben en `data/synthetic/` y el `manifest.json` incluye la
estructura y los puntos esperados de cada parcial. Todos los nombres, carnets,
correos y notas son ficticios (`@estudiante.example` y carnets `26-DXXXX-NNNN`).

## Casos cubiertos

- Perfiles de rendimiento variados: excelentes, sólidos, medios, bajos, en riesgo.
- Trayectorias: estudiantes que mejoran y que empeoran entre parciales.
- Asistencia correlacionada con el rendimiento y estudiantes por debajo del 80 %.
- Parcial cerrado con examen y parcial abierto sin examen.
- Cálculo de nota final definitiva en el curso cerrado.
- Evaluación all-zero, celdas `NP` (ausente), `NSP` (etiqueta) y celdas vacías.
- Sesión de asistencia no realizada.
