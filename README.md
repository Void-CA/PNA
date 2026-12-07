# PNA — Procesador de Notas y Asistencias

Aplicación de escritorio para docentes: importa los archivos de notas y asistencia del sistema académico, analiza el rendimiento del curso y guarda todo localmente para no volver a buscar los `.xls`.

Construida con **Tauri 2 + Rust + React** y persistencia en **SQLite** mediante MagicORM.

## Funcionalidades

- Importación de notas y asistencia en `.xls` / `.xlsx`.
- Inicio con clases recientes y fijadas; archivo para las que ya no estás revisando.
- Vistas completas de estudiante y evaluación, con métricas descriptivas y reportes.
- Detección automática de periodo, asignatura, grupo, estudiantes y tipo de archivo.
- Dos parciales por clase y cálculo de la nota final `(NP1 + NP2) / 2`.
- Chequeo rápido sin guardar o guardado en la biblioteca local.
- Detección de archivos idénticos y versiones actualizadas por huella SHA-256 y por contenido: las versiones nuevas reemplazan los datos del parcial y los archivos idénticos se omiten por defecto.
- Asistencias de solo lectura: vista por sesiones con lista de ausentes, matriz completa opcional y datos que se actualizan al reimportar.
- Rendimiento del parcial, proyección y resultado del curso separados del derecho a examen: niveles de puntos perdidos, estados de proyección y asistencia mínima del 80% por parcial.
- Reportes PDF y CSV de clase, parcial, evaluación y estudiante.
- Análisis por evaluación: concentración de la pérdida, dificultad y asociación con el rendimiento ordinario (DG01/DG02), con intervalos y sensibilidad a los supuestos.
- Estado automático del parcial: se cierra cuando el examen tiene al menos una nota mayor que 0; cada parcial vale 100 puntos.
- Proyección del curso desde el primer parcial: puntos restantes (incluye los pendientes del parcial abierto), exigencia y estados definitivo/asegurado/asequible/condicional/riesgoso/imposible/sin datos, calculados según la exigencia sobre los puntos que aún se pueden ganar.
- Densidad cómoda/compacta y ventana adaptada al monitor.
- Base SQLite local con respaldo consistente (`VACUUM INTO`).

## Estructura

```text
backend/                     # Aplicación Tauri (Rust)
  src/
    app/                     # Arranque, estado y plataforma
    db/                      # Modelos MagicORM, esquema y mapeo
    domain/                  # Parseo, notas, asistencia y análisis
    features/                # Clases, importaciones, asistencia y ajustes
  tests/
    fixtures/                # Archivos de prueba del dominio
  tauri.conf.json
frontend/                    # React + Vite + Tailwind
  src/
    app/                     # Bootstrap, rutas y shell
    shared/                  # UI, API y utilidades reutilizables
    features/                # classes, imports, settings y help
data/                        # Archivos de entrada para pruebas manuales
```

## Requisitos

- Rust 1.85+ (edición 2024)
- Node.js 22+
- pnpm 10+
- Dependencias del sistema para Tauri (WebKitGTK en Linux)

## Comandos

```bash
pnpm install              # instala frontend y CLI de Tauri
pnpm dev                  # inicia la app en modo desarrollo
pnpm build                # genera el instalador
pnpm frontend:build       # compila solo el frontend
pnpm frontend:test        # pruebas de lógica del frontend (Vitest)
pnpm backend:test         # pruebas de Rust (dominio + base de datos)
```

## Reglas de cálculo

- **NP parcial**: suma de los puntos obtenidos en las evaluaciones del parcial. El NP oficial del archivo es la fuente de verdad para la nota final.
- **Nota final**: `round((NP1 + NP2) / 2)`.
- **Aprobación**: nota final ≥ 70.
- **Puntos necesarios en P2 (con P1 cerrado)**: `139 − NP1`. Si supera 100, el estudiante ya no puede aprobar. El umbral es 139 porque `round((NP1 + NP2) / 2) ≥ 70` admite un promedio de 69.5.
- **Rendimiento del parcial**: puntos perdidos sobre puntos disponibles en las evaluaciones aplicadas. Bandas: Excelente menos de 15%, Bueno 15% a menos de 30%, Medio 30% a menos de 35%, Bajo 35% a menos de 40%, Muy Bajo 40% o más. Es un descriptor del parcial, provisional mientras el parcial sigue abierto; no es una proyección ni un riesgo de aprobación.
- **Proyección del curso**: `139 − (NP1 + NP2 actual)` sobre los puntos que aún puede ganar el estudiante. En el parcial 1 abierto incluye los pendientes de P1 y los 100 puntos de P2; en el parcial 2 incluye solo los pendientes de P2. Estados: asegurado, asequible, condicional, riesgoso, imposible o sin datos. Es una proyección, no una predicción.
- **Resultado del curso**: aprobado si la nota final llega a 70, reprobado si no; en curso mientras falte la nota final. La nota final oficial, si existe, gobierna sobre la calculada.
- **Asistencia**: presentes ÷ (presentes + ausentes + justificados). La justificación no cuenta como presente. El derecho a examen se conserva con **80% o más por parcial** y también se decide en el backend.
- **Estado del parcial**: se cierra automáticamente cuando el examen tiene al menos una nota mayor que 0. El estado se persiste al importar notas y es la autoridad que consumen la lista, el detalle y la analítica. Si el examen no existe o todas sus notas son 0, sigue en curso. Cada parcial vale 100 puntos; los pendientes son `100 − puntos evaluados` (excluye las evaluaciones all-zero). Si el segundo parcial tiene datos y el primero no está cerrado, PNA muestra una inconsistencia en lugar de cerrarlo por su cuenta.
- **Nota final**: si el archivo trae una `NOTA FINAL` oficial, esa nota gobierna el resultado del curso; la nota calculada se conserva para verificación y se marca la discrepancia. Si no hay oficial, se usa la calculada y se identifica como tal.
- **Examen**: tiene identidad institucional propia (`exam`) y se reconoce por la columna de examen o por el agregado `EXA[...]`. La analítica lo contrasta contra el composite de evaluaciones ordinarias y no lo mezcla en la consistencia; no afirma cobertura curricular ni representatividad.
- **Importación vigente**: una fuente activa por parcial y tipo (notas o asistencia). Las versiones anteriores se conservan como historial. Una reimportación reemplaza solo los hechos de esa fuente y reconcilia el roster: si un estudiante deja de aparecer en todas las fuentes activas, se elimina su inscripción y sus resultados.
- **Archivos anteriores**: si el archivo de origen es más antiguo que la versión vigente, la importación exige confirmación explícita.
- **Procedencia**: la nota parcial autoritativa se distingue de la oficial y de la calculada; los warnings del archivo activo se conservan y se vuelven a mostrar al abrir la clase.
- **Metadatos por estudiante**: el programa/carrera que trae cada archivo se guarda por inscripción y no se reemplaza por el programa del curso. Las líneas originales de periodo, asignatura y grupo también se conservan.
- **Errores y migraciones**: los errores conservan código, mensaje y contexto de operación/archivo/fila/columna. Las migraciones se aplican desde un registro versionado y actualizan `user_version` solo después de completar cada paso.
- **Evaluación probablemente no realizada**: si todos los estudiantes de un grupo de al menos 5 tienen 0 en una evaluación, se marca como posiblemente no realizada. No cuenta como aplicada, no participa en promedios ni insights y, mientras el parcial siga abierto, sus puntos se consideran pendientes en la proyección en lugar de puntos perdidos.

## Datos

La base se guarda en el directorio de datos de la aplicación:

- Linux: `~/.local/share/com.void.pna/pna.db`
- Windows: `%APPDATA%\com.void.pna\pna.db`

Los archivos importados se copian a `imports/` dentro de esa carpeta. Los respaldos se crean desde **Ajustes**.

## Pruebas

```bash
pnpm backend:test
pnpm frontend:test
```

Las pruebas del dominio usan los archivos reales en `backend/tests/fixtures/`. Las pruebas de base de datos importan una clase completa (notas y asistencia de dos parciales), verifican la nota final contra la columna oficial, la reimportación idempotente, el reemplazo de asistencias y la identidad de estudiantes con cambio de carrera. Las pruebas del frontend cubren las reglas de proyección/resultado, asistencia y el cálculo de asistencia.
