import type {
  ClassMetadata,
  CourseAnalysis,
  ImportAssignment,
} from '../types/domain';

const KEY = 'pna.quickCheck';

export interface QuickCheckPayload {
  course: CourseAnalysis;
  metadata: ClassMetadata;
  assignments: ImportAssignment[];
}

export function saveQuickCheck(payload: QuickCheckPayload): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    // Quick check is best-effort; the user can import again.
  }
}

export function readQuickCheck(): QuickCheckPayload | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as QuickCheckPayload;
  } catch {
    return null;
  }
}

export function clearQuickCheck(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Ignore.
  }
}
