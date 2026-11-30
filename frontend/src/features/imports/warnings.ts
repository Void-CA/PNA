import type { ParseWarning } from '@/features/classes/contracts/metadata';

const FRIENDLY: Record<string, string> = {
  unclassified_column: 'Encontramos una columna que no reconocemos; no se usará.',
  missing_carnet: 'Una fila no tenía carnet y se omitió.',
  duplicate_carnet: 'Un carnet aparecía repetido; se conservó la primera fila.',
  missing_name: 'Un estudiante no tenía nombre.',
  np_mismatch:
    'La nota oficial no coincide con la suma de las evaluaciones; revisa ese estudiante en el archivo.',
  cec_not_applied: 'La evaluación docente aún no está registrada.',
  unknown_attendance_symbol: 'Hay un símbolo de asistencia no reconocido.',
  duplicate_session: 'Hay una fecha repetida en el archivo.',
  program_column: 'La carrera se detectó en una columna sin título.',
};

export function warningText(warning: ParseWarning): string {
  return FRIENDLY[warning.code] ?? 'El archivo tiene una advertencia que conviene revisar.';
}
