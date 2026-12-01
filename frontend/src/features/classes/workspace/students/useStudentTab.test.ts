import { describe, expect, it } from 'vitest';

import { resolveStudentTab } from './useStudentTab';

describe('resolveStudentTab', () => {
  it('honors the new explicit tabs', () => {
    expect(resolveStudentTab('insights', '1', 1)).toBe('insights');
    expect(resolveStudentTab('partial2', '1', 1)).toBe('partial2');
    expect(resolveStudentTab('summary', '2', 2)).toBe('summary');
  });

  it('maps the old grades and attendance tabs to the partial in context', () => {
    expect(resolveStudentTab('grades', '2', 1)).toBe('partial2');
    expect(resolveStudentTab('grades', null, 2)).toBe('partial2');
    expect(resolveStudentTab('attendance', null, 1)).toBe('partial1');
    expect(resolveStudentTab('attendance', '1', 2)).toBe('partial1');
  });

  it('opens the matching partial when the link includes partial', () => {
    expect(resolveStudentTab(null, '1', 'final')).toBe('partial1');
    expect(resolveStudentTab(null, '2', 'final')).toBe('partial2');
  });

  it('falls back to the summary without an explicit partial', () => {
    expect(resolveStudentTab(null, null, 1)).toBe('summary');
    expect(resolveStudentTab(null, 'final', 'final')).toBe('summary');
    expect(resolveStudentTab('unknown', null, 1)).toBe('summary');
  });
});
