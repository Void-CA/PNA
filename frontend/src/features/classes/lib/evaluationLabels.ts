/**
 * Etiquetas compactas para nombres de evaluación en gráficos.
 *
 * Recharts resuelve el tooltip de un eje buscando el dato por la etiqueta del
 * eje X. Si dos evaluaciones se acortan igual ("Infraestructu…"), el tooltip
 * termina mostrando los datos de la primera. Estas etiquetas se desambiguan
 * agregando la parte final del nombre cuando hay colisiones.
 */

const SHORT_NAME_LIMIT = 14;
const SHORT_NAME_PREFIX = 12;
const MAX_LABEL_LENGTH = 32;

export function shortEvaluationName(name: string): string {
  return name.length > SHORT_NAME_LIMIT
    ? `${name.slice(0, SHORT_NAME_PREFIX)}…`
    : name;
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function distinctiveTail(name: string, others: string[]): string | null {
  const words = name.trim().split(/\s+/);
  for (let count = 1; count <= words.length; count += 1) {
    const tail = words.slice(-count).join(' ');
    const normalizedTail = normalize(tail);
    if (!others.some((other) => normalize(other).endsWith(normalizedTail))) {
      return tail;
    }
  }
  return null;
}

export function compactEvaluationLabels(names: string[]): string[] {
  const bases = names.map(shortEvaluationName);
  const groups = new Map<string, number[]>();

  bases.forEach((base, index) => {
    const group = groups.get(base);
    if (group) {
      group.push(index);
    } else {
      groups.set(base, [index]);
    }
  });

  const labels = [...bases];

  groups.forEach((indices, base) => {
    if (indices.length < 2) {
      return;
    }

    indices.forEach((index) => {
      const others = indices
        .filter((candidate) => candidate !== index)
        .map((candidate) => names[candidate]);
      const tail = distinctiveTail(names[index], others);
      if (!tail) {
        return;
      }
      const candidate = `${base} ${tail}`;
      labels[index] =
        candidate.length > MAX_LABEL_LENGTH
          ? `${candidate.slice(0, MAX_LABEL_LENGTH - 1)}…`
          : candidate;
    });

    // Si el sufijo no alcanzó (o la truncación volvió a colisionar), numera.
    const seen = new Set<string>();
    indices.forEach((index) => {
      let label = labels[index];
      if (seen.has(label)) {
        let suffix = 2;
        while (seen.has(`${label} (${suffix})`)) {
          suffix += 1;
        }
        label = `${label} (${suffix})`;
        labels[index] = label;
      }
      seen.add(label);
    });
  });

  return labels;
}
