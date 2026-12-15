#!/usr/bin/env node
/**
 * Genera los datasets sintéticos de PNA.
 *
 * Estructura institucional por parcial (100 puntos):
 *   - 60 puntos de trabajo ordinario (prácticas, laboratorios, proyectos…)
 *   - 10 puntos de evaluación docente (`CEC[10%]`)
 *   - 30 puntos de examen (`Examen` + `EXA[30%]`)
 *
 * Es decir, 70 % de trabajo ordinario y 30 % de examen. Cuando el parcial
 * todavía no tiene examen, la columna `Examen` se omite y `EXA[0%]` marca que
 * los 30 puntos siguen pendientes; así el resumen del parcial muestra 70/100.
 *
 * Uso:
 *   pnpm data:synthetic
 *
 * Los archivos son deterministas: el mismo seed produce los mismos datos.
 */
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', 'data', 'synthetic');

const PERIOD = 'IIIC-2026';
const ORDINARY_POINTS = 60;
const CEC_POINTS = 10;
const EXAM_POINTS = 30;

const FIRST = [
  'Ana', 'Sofía', 'Carlos', 'Diego', 'Valeria', 'Luis', 'Mariana', 'Jorge',
  'Camila', 'Daniel', 'Lucía', 'Gabriel', 'Paola', 'Andrés', 'Elena',
  'Ricardo', 'Natalia', 'Fernando', 'Isabel', 'Óscar', 'Claudia', 'Miguel',
  'Rosa', 'Héctor', 'Laura', 'Pedro', 'Alicia', 'Raúl', 'Mónica', 'Javier',
  'María José', 'Juan Pablo', 'Ana Lucía', 'Luis Fernando', 'Sara', 'Emilio',
];
const LAST = [
  'Herrera', 'Méndez', 'Rojas', 'Castillo', 'Vargas', 'Solís', 'Navarro',
  'Castro', 'Ríos', 'Medina', 'Paredes', 'Salinas', 'Córdoba', 'Fuentes',
  'Espinoza', 'Delgado', 'Ramírez', 'Torres', 'Molina', 'Campos', 'Aguirre',
  'Benítez', 'Carrillo', 'Guzmán', 'Peña', 'Sandoval', 'Duarte', 'Alvarado',
  'Leiva', 'Montoya', 'Blanco', 'Montalván', 'Chavarría', 'Sánchez',
];

function mulberry32(seed) {
  let state = seed;
  return function random() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const roundTo = (value, step = 0.5) => Math.round(value / step) * step;
const fmt = (value) => String(Number(value.toFixed(2)));

function buildRoster(count, seed) {
  const rnd = mulberry32(seed);
  const names = [];
  const used = new Set();
  while (names.length < count) {
    const first = FIRST[Math.floor(rnd() * FIRST.length)];
    const last = LAST[Math.floor(rnd() * LAST.length)];
    const name = `${first} ${last}`;
    if (used.has(name)) continue;
    used.add(name);
    names.push(name);
  }
  return names;
}

/** Habilidad base con mezcla de perfiles, no una uniforme plana. */
function drawAbility(rnd) {
  const roll = rnd();
  if (roll < 0.15) return 0.88 + rnd() * 0.08; // excelente
  if (roll < 0.65) return 0.76 + rnd() * 0.12; // sólido
  if (roll < 0.9) return 0.68 + rnd() * 0.08; // medio
  return 0.58 + rnd() * 0.1; // bajo
}

/** Trayectoria entre parciales: mejora, declive o estabilidad. */
function drawTrajectory(rnd) {
  const roll = rnd();
  if (roll < 0.15) return 0.04 + rnd() * 0.05;
  if (roll < 0.3) return -(0.04 + rnd() * 0.05);
  return (rnd() - 0.5) * 0.03;
}

/** Asistencia correlacionada con el rendimiento y con riesgo real. */
function drawAttendance(ability, rnd) {
  const base = 0.66 + ability * 0.34 + (rnd() - 0.5) * 0.12;
  const risk = rnd() < 0.12 ? 0.1 : 0;
  return clamp(base - risk, 0.45, 1);
}

function buildStudents(ds) {
  const rnd = mulberry32(ds.seed);
  const names = buildRoster(ds.count, ds.seed);
  return names.map((name, index) => {
    const abilityP1 = clamp(
      drawAbility(rnd) + (ds.abilityBias ?? 0),
      0.15,
      0.99,
    );
    const trajectory = drawTrajectory(rnd);
    const abilityP2 = clamp(abilityP1 + trajectory, 0.15, 0.99);
    const attendanceP1 = drawAttendance(abilityP1, rnd);
    const attendanceP2 = clamp(
      attendanceP1 + (rnd() - 0.5) * 0.1 + (trajectory > 0 ? 0.02 : -0.02),
      0.35,
      1,
    );
    const program = rnd() < 0.12 ? ds.altProgram : ds.program;
    const number = String(index + 1).padStart(4, '0');
    return {
      name,
      carnet: `26-D${ds.code}-${number}`,
      email: `demo.${ds.code}.${number}@estudiante.example`,
      program,
      abilityP1,
      abilityP2,
      attendanceP1,
      attendanceP2,
      examGap: -0.03 + (rnd() - 0.5) * 0.04 + (ds.examBias ?? 0),
      noise: 0.035 + rnd() * 0.035,
    };
  });
}

/** Dificultad propia de cada evaluación, fija por dataset. */
function buildSpecs(specs, seed) {
  return specs.map((spec, index) => {
    const rnd = mulberry32(seed + index * 97 + 31);
    return { ...spec, difficulty: 0.92 + rnd() * 0.1 };
  });
}

function scoreFor(student, ability, spec, rnd, examGap = 0) {
  const noise = (rnd() + rnd() + rnd() - 1.5) * student.noise;
  const pct = clamp(ability * spec.difficulty + noise + examGap, 0.08, 1);
  return roundTo(pct * spec.max, 0.5);
}

function sumPoints(cells) {
  const present = cells.filter(
    (cell) => cell.points != null && Number.isFinite(cell.points),
  );
  if (present.length === 0) return null;
  return roundTo(
    present.reduce((sum, cell) => sum + cell.points, 0),
    0.5,
  );
}

function buildPartial(ds, students, ordinal) {
  const specs = buildSpecs(
    ordinal === 1 ? ds.p1 : ds.p2,
    ds.seed + ordinal * 1000,
  );
  const closed = ordinal === 1 || ds.p2Closed;
  const examSpec = closed
    ? {
        name: 'Examen',
        max: EXAM_POINTS,
        difficulty: 0.94,
      }
    : null;
  const cecLabelStudents = new Set(ds.edge ? [1, 5] : []);

  const rows = students.map((student, studentIndex) => {
    const ability = ordinal === 1 ? student.abilityP1 : student.abilityP2;
    const rnd = mulberry32(
      ds.seed * 7919 + ordinal * 131 + studentIndex * 17 + 11,
    );

    const cells = specs.map((spec) => {
      if (spec.zero) {
        return { text: `0/${spec.max}`, points: 0 };
      }
      if (ds.edge && rnd() < 0.04) {
        return rnd() < 0.5
          ? { text: 'NP', points: null }
          : { text: '', points: null };
      }
      const points = scoreFor(student, ability, spec, rnd);
      return { text: `${fmt(points)}/${spec.max}`, points };
    });

    const acu = sumPoints(cells);

    let cec;
    if (cecLabelStudents.has(studentIndex)) {
      cec = { text: 'NSP', points: null };
    } else {
      const points = roundTo(8 + rnd() * 2, 0.5);
      cec = { text: fmt(points), points };
    }

    let exam = null;
    if (closed) {
      if (ds.edge && rnd() < 0.03) {
        exam = { text: 'NP', points: null };
      } else {
        const points = scoreFor(student, ability, examSpec, rnd, student.examGap);
        exam = { text: `${fmt(points)}/${EXAM_POINTS}`, points };
      }
    }

    const np = sumPoints(
      [{ points: acu }, cec, exam]
        .filter(Boolean)
        .map((value) => ({ points: value.points })),
    );
    return { student, cells, acu, cec, exam, np };
  });

  return { specs, closed, examSpec, rows };
}

function buildAttendance(ds, students, ordinal) {
  const sessions = ordinal === 1 ? ds.p1Sessions : ds.p2Sessions;
  const blankSession = ds.edge && ordinal === 2 ? 2 : -1;

  const records = students.map((student, studentIndex) => {
    const rnd = mulberry32(
      ds.seed * 104729 + ordinal * 313 + studentIndex * 23 + 5,
    );
    const rate = ordinal === 1 ? student.attendanceP1 : student.attendanceP2;
    const states = sessions.map((_, sessionIndex) => {
      if (sessionIndex === blankSession) return '';
      if (rnd() < rate) return '*';
      return rnd() < 0.35 ? '?' : 'x';
    });
    const present = states.filter((state) => state === '*').length;
    const counted = states.filter((state) => state !== '').length;
    const pct = counted > 0 ? roundTo((present / counted) * 100, 0.1) : null;
    return { student, states, pct };
  });

  const held = sessions.map((_, sessionIndex) =>
    records.some((record) => record.states[sessionIndex] !== ''),
  );

  return { sessions, records, held };
}

function addSheet(workbook, name, rows) {
  const worksheet = workbook.addWorksheet(name);
  worksheet.addRows(rows);
  worksheet.columns.forEach((column, index) => {
    column.width = index === 2 ? 34 : index === 3 ? 30 : 14;
  });
  return worksheet;
}

function metaRows(ds) {
  return [
    [`PERIODO: [${PERIOD}]`],
    [`ASIGNATURA: [${ds.code}] - [${ds.course}]`],
    [`GRUPO: [${ds.group}] - [${ds.year}]`],
    [],
  ];
}

async function writeGrades(file, ds, partial, includeFinal) {
  const workbook = new ExcelJS.Workbook();
  const headers = [
    '#',
    'CARNET',
    'Alumno',
    'Correo',
    null,
    ...partial.specs.map((spec) => spec.name),
  ];
  if (partial.closed) headers.push('Examen');
  headers.push(
    `ACU[${ORDINARY_POINTS}%]`,
    `CEC[${CEC_POINTS}%]`,
    `EXA[${partial.closed ? EXAM_POINTS : 0}%]`,
    'NP',
  );
  if (includeFinal) headers.push('NOTA FINAL');

  const rows = partial.rows.map((row, index) => {
    const values = [
      index + 1,
      row.student.carnet,
      row.student.name,
      row.student.email,
      row.student.program,
      ...row.cells.map((cell) => cell.text),
    ];
    if (partial.closed) values.push(row.exam?.text ?? '');
    values.push(
      row.acu ?? 0,
      row.cec.text,
      partial.closed ? (row.exam?.points ?? null) : 0,
      row.np,
    );
    if (includeFinal) {
      values.push(roundTo(((row.np ?? 0) + (row.finalNp ?? 0)) / 2, 0.5));
    }
    return values;
  });

  addSheet(workbook, 'Notas', [...metaRows(ds), headers, ...rows]);
  await workbook.xlsx.writeFile(file);
}

async function writeAttendance(file, ds, attendance) {
  const workbook = new ExcelJS.Workbook();
  const headers = [
    '#',
    'CARNET',
    'Alumno',
    null,
    ...attendance.sessions,
    '%',
  ];
  const rows = attendance.records.map((record, index) => [
    index + 1,
    record.student.carnet,
    record.student.name,
    record.student.program,
    ...record.states,
    record.pct,
  ]);
  addSheet(workbook, 'Asistencia', [...metaRows(ds), headers, ...rows]);
  await workbook.xlsx.writeFile(file);
}

const datasets = [
  {
    key: 'dataset-01-programacion',
    code: '0101',
    course: 'Programación I',
    group: 'Gpo 1',
    year: 'II AÑO',
    program: 'ICE',
    altProgram: 'IEM',
    count: 24,
    seed: 1101,
    examBias: -0.04,
    p2Closed: false,
    p1: [
      { name: 'Práctica 1', max: 10 },
      { name: 'Práctica 2', max: 10 },
      { name: 'Práctica 3', max: 10 },
      { name: 'Práctica 4', max: 15 },
      { name: 'Proyecto', max: 15 },
    ],
    p2: [
      { name: 'Práctica 5', max: 10 },
      { name: 'Práctica 6', max: 10 },
      { name: 'Práctica 7', max: 10 },
      { name: 'Proyecto final', max: 30 },
    ],
    p1Sessions: ['Sep 08', 'Sep 10', 'Sep 15', 'Sep 17', 'Sep 22', 'Sep 24', 'Sep 29', 'Oct 01', 'Oct 06', 'Oct 08'],
    p2Sessions: ['Oct 20', 'Oct 22', 'Oct 27', 'Oct 29', 'Nov 03', 'Nov 05', 'Nov 10', 'Nov 12'],
  },
  {
    key: 'dataset-02-bases-de-datos',
    code: '0202',
    course: 'Bases de Datos',
    group: 'Gpo 1',
    year: 'III AÑO',
    program: 'IEM',
    altProgram: 'ICE',
    count: 22,
    seed: 2202,
    abilityBias: 0.04,
    examBias: 0,
    p2Closed: false,
    p1: [
      { name: 'Laboratorio 1', max: 10 },
      { name: 'Laboratorio 2', max: 15 },
      { name: 'Práctica', max: 15 },
      { name: 'Taller', max: 20 },
    ],
    p2: [
      { name: 'Laboratorio 3', max: 10 },
      { name: 'Proyecto', max: 20 },
      { name: 'Práctica', max: 15 },
      { name: 'Taller', max: 15 },
    ],
    p1Sessions: ['Sep 09', 'Sep 16', 'Sep 23', 'Sep 30', 'Oct 07', 'Oct 14', 'Oct 21', 'Oct 28', 'Nov 04'],
    p2Sessions: ['Oct 22', 'Oct 29', 'Nov 05', 'Nov 12', 'Nov 19', 'Nov 26', 'Dec 03'],
  },
  {
    key: 'dataset-03-redes',
    code: '0303',
    course: 'Redes y Sistemas Distribuidos',
    group: 'Gpo 2',
    year: 'IV AÑO',
    program: 'ICE',
    altProgram: 'IEM',
    count: 20,
    seed: 3303,
    examBias: 0.03,
    p2Closed: true,
    p1: [
      { name: 'Tarea 1', max: 10 },
      { name: 'Tarea 2', max: 10 },
      { name: 'Taller', max: 20 },
      { name: 'Proyecto', max: 20 },
    ],
    p2: [
      { name: 'Tarea 3', max: 10 },
      { name: 'Taller', max: 20 },
      { name: 'Proyecto final', max: 30 },
    ],
    p1Sessions: ['Sep 11', 'Sep 18', 'Sep 25', 'Oct 02', 'Oct 09', 'Oct 16', 'Oct 23', 'Oct 30', 'Nov 06'],
    p2Sessions: ['Oct 24', 'Oct 31', 'Nov 07', 'Nov 14', 'Nov 21', 'Nov 28', 'Dec 05'],
  },
  {
    key: 'dataset-04-casos-limite',
    code: '0404',
    course: 'Estructuras de Datos',
    group: 'Gpo 3',
    year: 'II AÑO',
    program: 'ICE',
    altProgram: 'IEM',
    count: 9,
    seed: 4404,
    abilityBias: 0.08,
    examBias: -0.02,
    p2Closed: false,
    edge: true,
    p1: [
      { name: 'Práctica 1', max: 10 },
      { name: 'Práctica 2', max: 15 },
      { name: 'Proyecto', max: 20 },
      { name: 'Taller', max: 15 },
    ],
    p2: [
      { name: 'Práctica 3', max: 10, zero: true },
      { name: 'Práctica 4', max: 15 },
      { name: 'Proyecto final', max: 20 },
      { name: 'Taller', max: 15 },
    ],
    p1Sessions: ['Sep 12', 'Sep 19', 'Sep 26', 'Oct 03', 'Oct 10', 'Oct 17'],
    p2Sessions: ['Oct 25', 'Nov 01', 'Nov 08', 'Nov 15', 'Nov 22'],
  },
];

function registeredPoints(partial) {
  if (!partial.closed) {
    const ordinary = partial.specs
      .filter((spec) => !spec.zero)
      .reduce((sum, spec) => sum + spec.max, 0);
    const cec = partial.rows.some((row) => row.cec.points !== null)
      ? CEC_POINTS
      : 0;
    return ordinary + cec;
  }
  return 100;
}

async function main() {
  fs.mkdirSync(ROOT, { recursive: true });

  for (const entry of fs.readdirSync(ROOT)) {
    if (entry.startsWith('dataset-')) {
      fs.rmSync(path.join(ROOT, entry), { recursive: true, force: true });
    }
  }

  const manifest = [];

  for (const ds of datasets) {
    const folder = path.join(ROOT, ds.key);
    fs.mkdirSync(folder, { recursive: true });
    const students = buildStudents(ds);

    const p1 = buildPartial(ds, students, 1);
    const p2 = buildPartial(ds, students, 2);

    // La nota final oficial solo existe cuando ambos parciales están cerrados.
    if (ds.p2Closed) {
      p2.rows.forEach((row, index) => {
        row.finalNp = p1.rows[index].np;
      });
    }

    await writeGrades(
      path.join(folder, '01-P1-notas.xlsx'),
      ds,
      p1,
      false,
    );
    await writeAttendance(
      path.join(folder, '02-P1-asistencia.xlsx'),
      ds,
      buildAttendance(ds, students, 1),
    );
    await writeGrades(
      path.join(folder, '03-P2-notas.xlsx'),
      ds,
      p2,
      ds.p2Closed,
    );
    await writeAttendance(
      path.join(folder, '04-P2-asistencia.xlsx'),
      ds,
      buildAttendance(ds, students, 2),
    );

    const expectedP1 = registeredPoints(p1);
    const expectedP2 = registeredPoints(p2);

    manifest.push({
      folder: ds.key,
      course: ds.course,
      code: ds.code,
      group: ds.group,
      year: ds.year,
      period: PERIOD,
      students: ds.count,
      files: [
        '01-P1-notas.xlsx',
        '02-P1-asistencia.xlsx',
        '03-P2-notas.xlsx',
        '04-P2-asistencia.xlsx',
      ],
      structure: {
        ordinary: ORDINARY_POINTS,
        cec: CEC_POINTS,
        exam: EXAM_POINTS,
        p1Closed: p1.closed,
        p2Closed: p2.closed,
      },
      expectedPoints: {
        partial1: { registered: expectedP1, pending: 100 - expectedP1 },
        partial2: { registered: expectedP2, pending: 100 - expectedP2 },
      },
      notes: ds.edge
        ? 'Incluye una evaluación all-zero, celdas NP/NSP, una sesión de asistencia no realizada y un grupo pequeño.'
        : ds.p2Closed
          ? 'Ambos parciales cerrados: nota final definitiva y NOTA FINAL oficial.'
          : 'Parcial 2 abierto: 70 puntos ordinarios registrados y 30 de examen pendientes.',
    });

    console.log(`created ${ds.key} (${ds.count} students)`);
  }

  fs.writeFileSync(
    path.join(ROOT, 'manifest.json'),
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        privacy:
          'Synthetic data only. Names, carnets, emails and grades are fictitious.',
        structure:
          'Cada parcial: 60 pts ordinarios + 10 pts CEC + 30 pts examen (70/30).',
        datasets: manifest,
      },
      null,
      2,
    )}\n`,
  );

  console.log(`root: ${ROOT}`);
}

await main();
