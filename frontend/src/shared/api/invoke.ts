import { invoke } from '@tauri-apps/api/core';

export interface ApiErrorContext {
  operation?: string;
  file?: string;
  row?: number;
  column?: number;
}

export class ApiError extends Error {
  code: string;
  context?: ApiErrorContext;

  constructor(code: string, message: string, context?: ApiErrorContext) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.context = context;
  }
}

function normalizeError(error: unknown): ApiError {
  if (typeof error === 'string') {
    return new ApiError('unknown', error);
  }

  if (error && typeof error === 'object') {
    const candidate = error as {
      code?: string;
      message?: string;
      context?: ApiErrorContext;
    };
    if (candidate.message) {
      return new ApiError(
        candidate.code ?? 'unknown',
        candidate.message,
        candidate.context,
      );
    }
  }

  return new ApiError('unknown', 'Ocurrió un error inesperado');
}

export async function call<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw normalizeError(error);
  }
}
