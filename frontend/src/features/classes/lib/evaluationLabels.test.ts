import { describe, expect, it } from 'vitest';

import {
  compactEvaluationLabels,
  shortEvaluationName,
} from './evaluationLabels';

describe('evaluation chart labels', () => {
  it('keeps the compact form for unique names', () => {
    expect(shortEvaluationName('Base de datos relacional')).toBe(
      'Base de dato…',
    );
    expect(shortEvaluationName('Examen')).toBe('Examen');
  });

  it('disambiguates names that share the same prefix', () => {
    const labels = compactEvaluationLabels([
      'Infraestructura de un servicio con contenedores',
      'Infraestructura con máquinas virtuales',
    ]);

    expect(new Set(labels).size).toBe(2);
    expect(labels[0]).toContain('contenedores');
    expect(labels[1]).toContain('virtuales');
  });
});
