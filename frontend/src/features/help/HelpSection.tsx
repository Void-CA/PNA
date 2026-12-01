import type { ReactNode } from 'react';
import { CalendarDays, FileDown, HelpCircle, Pin, UploadCloud } from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { PageHeader } from '@/shared/components/PageHeader';

export function HelpSection() {
  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="Ayuda"
        title="Guía rápida"
        description="Lo esencial para importar, revisar y organizar tus clases."
      />

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UploadCloud size={18} className="text-indigo-600" /> Empezar
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <Step
              number="1"
              title="Importa"
              text="Elige los archivos de notas y asistencia. Puedes cargar los cuatro archivos de una clase: notas y asistencia de cada parcial."
            />
            <Step
              number="2"
              title="Revisa"
              text="Confirma el parcial de cada archivo. PNA reconoce el periodo, la asignatura, el grupo y los estudiantes."
            />
            <Step
              number="3"
              title="Guarda"
              text="Analiza sin guardar para una revisión rápida o guarda la clase para consultarla después."
            />
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Notas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <Info label="Nota parcial (NP)">
                Suma de los puntos obtenidos en las evaluaciones del parcial.
              </Info>
              <Info label="Nota final">
                Es el promedio de la nota del primer parcial y la del segundo.
              </Info>
              <Info label="Aprobación">
                La nota mínima es <strong>70</strong>. Si solo tienes las notas del
                primer parcial, PNA indica cuántos puntos necesitas en el segundo.
              </Info>
              <Alert tone="info">
                El rendimiento, la proyección y el resultado final son conceptos
                distintos. El rendimiento describe lo ya evaluado; la proyección usa
                los puntos que quedan; el resultado se conoce cuando existe la nota
                final.
              </Alert>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays size={18} className="text-teal-600" /> Asistencia
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <div className="grid grid-cols-4 gap-2 text-center">
                <Symbol symbol="✓" label="Presente" className="text-emerald-700 bg-emerald-50" />
                <Symbol symbol="✕" label="Ausente" className="text-rose-700 bg-rose-50" />
                <Symbol symbol="J" label="Justificado" className="text-amber-700 bg-amber-50" />
                <Symbol symbol="—" label="Sin registrar" className="text-slate-500 bg-slate-50" />
              </div>
              <Info label="Porcentaje">
                Presentes ÷ (presentes + ausentes + justificados). La justificación no
                suma como presente.
              </Info>
              <Info label="Derecho a examen">
                Se conserva con <strong>80% o más</strong> de asistencia en cada parcial.
              </Info>
              <p className="text-xs text-slate-500">
                En la pestaña Asistencia puedes revisar la lista de ausentes por sesión y
                usar la matriz completa. Los datos son de solo lectura: se actualizan al
                reimportar el archivo.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Rendimiento, proyección y resultado</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Rendimiento sobre puntos evaluados
            </p>
            <StatusRow status="Al día" variant="success" text="70% o más de los puntos evaluados." />
            <StatusRow status="Atención" variant="warning" text="Entre 60% y 69% de los puntos evaluados." />
            <StatusRow status="Bajo" variant="destructive" text="Entre 50% y 59% de los puntos evaluados." />
            <StatusRow status="Muy bajo" variant="destructive" text="Menos de 50% de los puntos evaluados." />
            <StatusRow status="Sin datos" variant="secondary" text="Todavía no hay evaluaciones aplicadas para el estudiante." />
            <div className="border-t border-slate-100 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Proyección para aprobar
              </p>
              <StatusRow status="Asegurado" variant="success" text="Ya alcanzó la suma mínima para aprobar." />
              <StatusRow status="Asequible" variant="success" text="Necesita hasta la mitad de los puntos que quedan." />
              <StatusRow status="Condicional" variant="warning" text="Necesita más de la mitad y hasta tres cuartos de los puntos que quedan." />
              <StatusRow status="Riesgoso" variant="destructive" text="Necesita más de tres cuartos de los puntos que quedan." />
              <StatusRow status="Imposible" variant="destructive" text="Ni siquiera ganando todos los puntos restantes alcanza para 70." />
            </div>
            <div className="border-t border-slate-100 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Resultado del curso
              </p>
              <StatusRow status="Aprobado" variant="success" text="La nota final del curso llegó a 70." />
              <StatusRow status="Reprobado" variant="destructive" text="La nota final del curso no llegó a 70." />
              <StatusRow status="En curso" variant="secondary" text="Todavía falta la nota final." />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Pin size={18} className="text-indigo-600" /> Organizar clases
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>
                <strong>Fijar</strong> mantiene una clase al inicio. Las clases que ya no
                estás revisando pueden ir a <strong>Archivo</strong> sin perder datos.
              </p>
              <p>
                Desde Archivo puedes restaurarlas cuando las necesites. La búsqueda y el
                filtro por periodo funcionan en ambas secciones.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileDown size={18} className="text-indigo-600" /> Reportes y respaldo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>
                Cada clase, parcial, evaluación y estudiante puede exportarse en PDF o
                CSV.
              </p>
              <p>
                En <strong>Ajustes</strong> puedes crear una copia de seguridad y
                restaurarla. La restauración se aplica al reiniciar y conserva un respaldo
                de la base actual.
              </p>
              <Badge variant="secondary">Tus datos no salen de este equipo</Badge>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Preguntas frecuentes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600">
            <Faq
              question="¿Por qué un archivo aparece como ya importado?"
              answer="PNA compara el archivo y sus datos con lo ya guardado. Si es idéntico, lo omite para no repetir la importación; si trae datos nuevos, actualiza el parcial. Puedes abrir la clase existente antes de decidir."
            />
            <Faq
              question="¿Qué significan NSP y AR?"
              answer="Son etiquetas del sistema académico. NSP indica que una evaluación no está registrada; AR es otra etiqueta oficial. PNA las conserva sin inventar notas."
            />
            <Faq
              question="¿Puedo importar solo notas o solo asistencia?"
              answer="Sí. La clase se crea igual y puedes agregar el otro archivo después. La asistencia es de solo lectura: se reemplaza al reimportar su archivo."
            />
            <Faq
              question="¿Qué pasa si reimporto un parcial?"
              answer="La versión nueva reemplaza las notas y la asistencia de ese parcial. PNA conserva solo la versión vigente de cada archivo."
            />
          </CardContent>
        </Card>

        <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
          <HelpCircle size={13} /> Si algo no coincide con el sistema académico, revisa el
          archivo original desde la clase o consulta a soporte.
        </div>
      </div>
    </div>
  );
}

function Step({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
          {number}
        </div>
        <div className="font-bold text-slate-800">{title}</div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">{text}</p>
    </div>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="text-xs leading-relaxed text-slate-600">{children}</div>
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
      <Badge variant={variant} className="w-32 justify-center shrink-0">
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
      <p className="mt-2 text-xs leading-relaxed text-slate-600">{answer}</p>
    </details>
  );
}
