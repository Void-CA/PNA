import type { PartialSelection } from '../contracts/selection';

type ParamValue = string | number | null | undefined;

export interface ClassLinkParams {
  partial?: PartialSelection;
}

export interface StudentsLinkParams extends ClassLinkParams {
  risk?: string;
  projection?: string;
  attendance?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  range?: string;
  delta?: string;
}

function build(path: string, params?: object): string {
  if (!params) return path;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as [
    string,
    ParamValue,
  ][]) {
    if (value === null || value === undefined || value === '') continue;
    search.set(key, String(value));
  }

  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export function classOverviewPath(
  classId: string,
  params: ClassLinkParams = {},
): string {
  return build(`/classes/${classId}`, params);
}

export function studentsPath(
  classId: string,
  params: StudentsLinkParams = {},
): string {
  return build(`/classes/${classId}/students`, params);
}

export function studentPath(
  classId: string,
  carnet: string,
  params: ClassLinkParams = {},
): string {
  return build(
    `/classes/${classId}/students/${encodeURIComponent(carnet)}`,
    params,
  );
}

export function evaluationsPath(
  classId: string,
  params: ClassLinkParams & { partial: PartialSelection },
): string {
  return build(`/classes/${classId}/evaluations`, params);
}

export function evaluationPath(
  classId: string,
  evaluationId: string,
  params: ClassLinkParams & { partial: PartialSelection },
): string {
  return build(
    `/classes/${classId}/evaluations/${encodeURIComponent(evaluationId)}`,
    params,
  );
}

export function attendancePath(
  classId: string,
  params: ClassLinkParams = {},
): string {
  return build(`/classes/${classId}/attendance`, params);
}

export function importsPath(
  classId: string,
  params: ClassLinkParams = {},
): string {
  return build(`/classes/${classId}/imports`, params);
}
