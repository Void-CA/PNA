import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Database,
  FileSpreadsheet,
  HelpCircle,
  Save,
  UploadCloud,
} from 'lucide-react';

import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

export function HelpSection() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">
          Ayuda
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight mt-1 flex items-center gap-2">
          <HelpCircle className="text-indigo-600" size={28} />
          Guía rápida
        </h1>
        <p className="text-slate-500 mt-1">
          Cómo importar, interpretar y conservar las notas y asistencias.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Flujo de trabajo</CardTitle>
        </CardHeader>
        <CardContent className="grid md:grid-cols-3 gap-4">
          <Step
            number="1"
            icon={UploadCloud}
            title="Importa"
            text="Elige los archivos de notas y asistencia. Puedes cargar los 4 archivos de una clase: notas y asistencia de cada parcial."
          />
          <Step
            number="2"
            icon={BookOpen}
            title="Revisa"
            text="Confirma el parcial de cada archivo. El sistema detecta periodo, asignatura, grupo y estudiantes automáticamente."
          />
          <Step
            number="3"
            icon={Save}
            title="Guarda"
            text="Analiza sin guardar para un chequeo rápido o guarda en la biblioteca para consultarlo después sin buscar los XLS."
          />
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet size={18} className="text-indigo-600" /> Cálculo de notas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-600">
            <Formula title="Nota parcial (NP)">
              Suma de los puntos obtenidos en las evaluaciones del parcial. Se contrasta
              con el NP oficial del archivo; si hay diferencia, se muestra una advertencia
              en la importación.
            </Formula>
            <Formula title="Nota final">
              <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                (NP1 + NP2) / 2
              </code>{' '}
              redondeada, igual que la columna <strong>NOTA FINAL</strong> del sistema
              académico.
            </Formula>
            <Formula title="Aprobación">
              La nota mínima es <strong>70</strong>. Si solo tienes el Parcial 1, la app
              calcula cuántos puntos necesitas en el P2; si son más de 100, muestra
              “Imposible”.
            </Formula>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              Un estudiante puede aparecer “Reprobado” desde el P1 si matemáticamente ya
              no alcanza 70, aunque le vaya bien en el parcial.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck size={18} className="text-teal-600" /> Asistencia
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-600">
            <div className="grid grid-cols-4 gap-2 text-center">
              <Symbol symbol="✓" label="Presente" className="text-emerald-700 bg-emerald-50" />
              <Symbol symbol="✕" label="Ausente" className="text-rose-700 bg-rose-50" />
              <Symbol symbol="J" label="Justificado" className="text-amber-700 bg-amber-50" />
              <Symbol symbol="—" label="Sin registrar" className="text-slate-400 bg-slate-50" />
            </div>
            <Formula title="Porcentaje calculado">
              Presentes ÷ (presentes + ausentes + justificados). La justificación no suma
              como presente.
            </Formula>
            <Formula title="Riesgo">
              Se marca en riesgo a quien tenga menos de <strong>75%</strong> de asistencia.
            </Formula>
            <p className="text-xs text-slate-500">
              En la pestaña Asistencia puedes hacer clic en una celda para cambiar el
              estado, marcar toda una sesión y agregar o eliminar sesiones. Los cambios se
              guardan en SQLite al instante.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estados académicos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <StatusRow status="Aprobado" variant="success" text="La nota final llegó a 70." />
          <StatusRow status="Bueno" variant="info" text="Avance del parcial por encima del 70%." />
          <StatusRow status="Advertencia" variant="warning" text="Avance entre 50% y 70% de lo evaluado." />
          <StatusRow status="Crítico" variant="destructive" text="Avance menor al 50%, pero aún es posible aprobar." />
          <StatusRow status="Reprobado" variant="destructive" text="Matemáticamente ya no alcanza 70 con el P2 (o la nota final es menor a 70)." />
          <StatusRow status="En curso" variant="secondary" text="Todavía no hay notas suficientes para clasificar." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database size={18} className="text-indigo-600" /> Datos y respaldos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-600">
          <p>
            Todo se guarda en una base SQLite local. Los archivos originales se copian a la
            carpeta de datos para que puedas consultarlos o reimportarlos.
          </p>
          <div className="flex items-center gap-2 text-xs">
            <Badge variant="secondary">Sin internet</Badge>
            <Badge variant="secondary">SQLite</Badge>
            <Badge variant="secondary">Datos locales</Badge>
          </div>
          <p className="text-xs text-slate-500">
            En <strong>Ajustes</strong> puedes ver la ruta de la base, abrir la carpeta y
            crear un respaldo consistente con <code>VACUUM INTO</code>.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preguntas frecuentes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-600">
          <Faq
            question="¿Qué significan NSP y AR?"
            answer="Son etiquetas del sistema académico. NSP indica que la evaluación no se presentó o no está aplicada; AR es otra etiqueta oficial. Se conservan y no se inventan notas."
          />
          <Faq
            question="¿Por qué me dice que un archivo ya fue importado?"
            answer="La app calcula una huella SHA-256 del archivo. Si coincide con una importación anterior, ofrece abrir la clase guardada o reemplazarla."
          />
          <Faq
            question="¿Puedo importar solo las notas o solo la asistencia?"
            answer="Sí. La clase se crea igual y puedes agregar el otro archivo después. También puedes crear sesiones de asistencia manualmente."
          />
          <Faq
            question="¿Qué pasa si reimporto un parcial?"
            answer="Las notas de ese parcial se reemplazan. La asistencia se fusiona por fecha: se actualizan las marcas de las sesiones del archivo y se conservan las sesiones creadas a mano."
          />
          <Faq
            question="¿Dónde veo los archivos que importé?"
            answer="En la pestaña Importaciones de la clase. Cada registro tiene la fecha, el nombre del archivo y un botón para mostrar el archivo en su carpeta."
          />
        </CardContent>
      </Card>

      <div className="text-center text-xs text-slate-400 flex items-center justify-center gap-1">
        <ArrowRight size={12} /> Empieza en <strong>Importar</strong> o abre una clase
        guardada desde <strong>Inicio</strong>.
      </div>
    </div>
  );
}

function Step({
  number,
  icon: Icon,
  title,
  text,
}: {
  number: string;
  icon: typeof UploadCloud;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
          {number}
        </div>
        <Icon size={18} className="text-indigo-600" />
        <div className="font-bold text-slate-800">{title}</div>
      </div>
      <p className="text-xs text-slate-500 mt-2 leading-relaxed">{text}</p>
    </div>
  );
}

function Formula({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
        {title}
      </div>
      <div className="text-xs text-slate-600 leading-relaxed">{children}</div>
    </div>
  );
}

function Symbol({
  symbol,
  label,
  className,
}: {
  symbol: string;
  label: string;
  className: string;
}) {
  return (
    <div className={`rounded-lg p-2 ${className}`}>
      <div className="text-lg font-black">{symbol}</div>
      <div className="text-[10px] font-semibold">{label}</div>
    </div>
  );
}

function StatusRow({
  status,
  variant,
  text,
}: {
  status: string;
  variant: 'success' | 'info' | 'warning' | 'destructive' | 'secondary';
  text: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Badge variant={variant} className="w-28 justify-center shrink-0">
        {status}
      </Badge>
      <span className="text-xs text-slate-600 pt-0.5">{text}</span>
    </div>
  );
}

function Faq({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2">
      <summary className="cursor-pointer text-sm font-semibold text-slate-800">
        {question}
      </summary>
      <p className="text-xs text-slate-600 mt-2 leading-relaxed">{answer}</p>
    </details>
  );
}
