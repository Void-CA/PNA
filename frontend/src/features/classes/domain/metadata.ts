export interface ClassMetadata {
  period: string | null;
  course_code: string | null;
  course_name: string | null;
  group_label: string | null;
  year_label: string | null;
  program_label: string | null;
  description_lines: string[];
}

export interface ParseWarning {
  code: string;
  message: string;
  row: number | null;
  column: number | null;
}
