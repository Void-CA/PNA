# PNA — Procesador de Notas y Asistencias

Aplicación de escritorio para analizar notas y asistencias académicas desde archivos `.xls`/`.xlsx`, con persistencia local en SQLite.

## Estructura

```text
backend/                 # Aplicación Tauri (Rust)
  src/                   # Comandos, estado y capa de base de datos
  crates/core/           # pna_core: parser, estadísticas y reglas de negocio
  tauri.conf.json
frontend/                # Interfaz React + Vite
  src/
data/                    # Archivos de entrada para pruebas manuales
```

## Requisitos

- Rust (edición 2024 para `pna_core`)
- Node.js 22+
- pnpm 10+
- Dependencias de Tauri para el sistema operativo

## Comandos

```bash
pnpm install          # instala frontend y CLI de Tauri
pnpm dev              # inicia la app en modo desarrollo
pnpm build            # genera el instalador
pnpm frontend:build   # compila solo el frontend
pnpm backend:test     # pruebas de Rust
```

## Estado

En migración desde la versión WASM hacia Tauri + SQLite (MagicORM).

> Durante la migración, `frontend/pkg/` contiene el build WASM legado solo para desarrollo local. No se versiona y se elimina cuando el frontend pase a consumir los comandos de Tauri.
