export interface AppInfo {
  version: string;
  database_path: string;
  data_dir: string;
  class_count: number;
  student_count: number;
  schema_version: number;
}

export interface BackupInfo {
  class_count: number;
  student_count: number;
  partial_count: number;
  schema_version: number;
  modified_at: number | null;
}
