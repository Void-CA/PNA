import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  FileDown,
  Gauge,
  GraduationCap,
  HelpCircle,
  Pin,
  Rocket,
  Settings2,
  ShieldCheck,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { PageHeader } from '@/shared/components/PageHeader';
import { cn } from '@/shared/lib/utils';

const SECTIONS = [
  { id: 'empezar', label: 'Empezar', icon: Rocket },
  { id: 'notas', label: 'Notas', icon: GraduationCap },
  { id: 'asistencia', label: 'Asistencia', icon: CalendarDays },
  { id: 'estados', label: 'Estados y proyección', icon: Gauge },
  { id: 'organizar', label: 'Organizar y exportar', icon: Pin },
  { id: 'faq', label: 'Preguntas frecuentes', icon: HelpCircle },
] as const;

export function HelpSection() {
  const [active, setActive] = useActiveSection();

  const goTo = (id: string) => {
    setActive(id);
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    document.getElementById(id)?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Ayuda"
        title="Guía rápida"
        description="Lo esencial para importar, leer los estados y organizar tus clases. Todo ocurre en tu equipo."
        actions={
          <>
            <Button asChild className="gap-2 bg-indigo-600 hover:bg-indigo-500">
              <Link to="/import">
                <UploadCloud size={16} />
                Importar archivos
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link to="/settings">
                <Settings2 size={16} />
                Ajustes
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6">
          <Card>
            <CardHeader className="hidden border-b border-slate-100 p-4 lg:block">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Compass size={15} className="text-indigo-600" />
                En esta guía
              </CardTitle>
            </CardHeader>

            <nav
              className="flex flex-wrap gap-1 p-2 lg:block lg:space-y-0.5"
              aria-label="Secciones de la ayuda"
            >
              {SECTIONS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => goTo(id)}
                  aria-current={active === id ? 'location' : undefined}
                  className={cn(
                    'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] transition-colors lg:w-full lg:whitespace-normal',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    active === id
                      ? 'bg-indigo-50 font-semibold text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  <Icon
                    size={15}
                    className={cn(
                      'shrink-0',
                      active === id ? 'text-indigo-600' : 'text-slate-400',
                    )}
                  />
                  <span className="min-w-0">{label}</span>
                </button>
              ))}
            </nav>

            <div className="hidden border-t border-slate-100 p-3 lg:block">
              <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                <ShieldCheck
                  size={14}
                  className="mt-0.5 shrink-0 text-emerald-600"
                />
                <span>
                  Todo se procesa y se guarda en este equipo. Nada se envía a
                  internet.
                </span>
              </div>
            </div>
          </Card>
        </aside>

        <div className="min-w-0 space-y-7">
          <GuideSection
            id="empezar"
            icon={Rocket}
            title="Empezar"
            description="Tres pasos: importa, revisa y guarda."
          >
            <div className="grid overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:grid-cols-3 md:divide-x md:divide-slate-100">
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
            </div>
          </GuideSection>

          <GuideSection
            id="notas"
            icon={GraduationCap}
            title="Notas"
            description="Cómo se calcula lo que ves en cada parcial y al cierre del curso."
          >
            <Card>
              <CardContent className="p-5">
                <div className="grid gap-3 md:grid-cols-3">
                  <Fact label="Nota parcial (NP)" value="Suma">
                    Puntos obtenidos en las evaluaciones del parcial.
                  </Fact>
                  <Fact label="Nota final" value="Promedio">
                    Es el promedio de la nota del primer parcial y la del
                    segundo.
                  </Fact>
                  <Fact label="Aprobación" value="≥ 70">
                    La nota mínima es <strong>70</strong>. Si solo tienes las
                    notas del primer parcial, PNA indica cuántos puntos
                    necesitas en el segundo.
                  </Fact>
                </div>

                <Alert tone="info" className="mt-4">
                  La nota, la proyección y el resultado final son conceptos
                  distintos. La nota describe lo ya evaluado; la proyección usa
                  los puntos que quedan; el resultado se conoce cuando existe la
                  nota final.
                </Alert>
              </CardContent>
            </Card>
          </GuideSection>

          <GuideSection
            id="asistencia"
            icon={CalendarDays}
            title="Asistencia"
            description="Solo lectura: se actualiza al reimportar el archivo."
          >
            <Card>
              <CardContent className="grid gap-5 p-5 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Marcas de la matriz
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <AttendanceSymbol
                      symbol="✓"
                      label="Presente"
                      className="bg-emerald-50 text-emerald-700"
                    />
                    <AttendanceSymbol
                      symbol="✕"
                      label="Ausente"
                      className="bg-rose-50 text-rose-700"
                    />
                    <AttendanceSymbol
                      symbol="J"
                      label="Justificado"
                      className="bg-amber-50 text-amber-700"
                    />
                    <AttendanceSymbol
                      symbol="—"
                      label="Sin registrar"
                      className="bg-slate-50 text-slate-500"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                    <DefRow label="Porcentaje">
                      Presentes ÷ (presentes + ausentes + justificados). La
                      justificación no suma como presente.
                    </DefRow>
                    <DefRow label="Derecho a examen">
                      Se conserva con <strong>80% o más</strong> de asistencia
                      en cada parcial.
                    </DefRow>
                  </dl>
                  <p className="text-xs leading-relaxed text-slate-500">
                    En la pestaña Asistencia puedes revisar la lista de ausentes
                    por sesión y usar la matriz completa. Los datos son de solo
                    lectura: se actualizan al reimportar el archivo.
                  </p>
                </div>
              </CardContent>
            </Card>
          </GuideSection>

          <GuideSection
            id="estados"
            icon={Gauge}
            title="Estados y proyección"
            description="Cada etiqueta responde a una pregunta distinta. No son intercambiables."
          >
            <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
              <StatusGroup
                title="Rendimiento del parcial"
                description="Puntos perdidos sobre los disponibles. Es provisional mientras el parcial sigue abierto y no es una proyección."
              >
                <StatusRow status="Excelente" tone="emerald-strong">
                  Pierde menos del 15% de los puntos disponibles.
                </StatusRow>
                <StatusRow status="Bueno" tone="emerald">
                  Pierde entre 15% y menos del 30%.
                </StatusRow>
                <StatusRow status="Medio" tone="amber">
                  Pierde entre 30% y menos del 35%.
                </StatusRow>
                <StatusRow status="Bajo" tone="orange">
                  Pierde entre 35% y menos del 40%.
                </StatusRow>
                <StatusRow status="Muy Bajo" tone="rose">
                  Pierde 40% o más de los puntos disponibles.
                </StatusRow>
                <StatusRow status="Sin datos" tone="slate">
                  Todavía no hay evaluaciones aplicadas.
                </StatusRow>
              </StatusGroup>

              <StatusGroup
                title="Proyección para aprobar"
                description="Puntos que faltan para 70, comparados con los que el estudiante aún puede ganar."
                className="md:col-span-2 xl:col-span-1"
              >
                <StatusRow status="Definitivo" tone="slate">
                  El curso está cerrado; no quedan puntos por ganar.
                </StatusRow>
                <StatusRow status="Asegurado" tone="emerald-strong">
                  Ya alcanzó la suma mínima para aprobar.
                </StatusRow>
                <StatusRow status="Asequible" tone="emerald">
                  Necesita menos de un punto o hasta la mitad de los puntos que
                  quedan.
                </StatusRow>
                <StatusRow status="Condicional" tone="amber">
                  Necesita más de la mitad y hasta tres cuartos de los puntos
                  que quedan.
                </StatusRow>
                <StatusRow status="Riesgoso" tone="orange">
                  Necesita más de tres cuartos de los puntos que quedan.
                </StatusRow>
                <StatusRow status="Imposible" tone="rose">
                  Necesita más puntos de los que quedan.
                </StatusRow>
                <StatusRow status="Sin datos" tone="slate">
                  No hay datos suficientes para proyectar.
                </StatusRow>
              </StatusGroup>

              <StatusGroup
                title="Resultado del curso"
                description="Se conoce cuando existe la nota final."
                note="Si el archivo trae una nota final oficial, esa nota manda. PNA conserva la calculada para comparar."
              >
                <StatusRow status="Aprobado" tone="emerald">
                  La nota final del curso llegó a 70.
                </StatusRow>
                <StatusRow status="Reprobado" tone="rose">
                  La nota final del curso no llegó a 70.
                </StatusRow>
                <StatusRow status="En curso" tone="slate">
                  Todavía falta la nota final.
                </StatusRow>
              </StatusGroup>
            </div>
          </GuideSection>

          <GuideSection
            id="organizar"
            icon={Pin}
            title="Organizar y exportar"
            description="Mantén el inicio limpio y comparte resultados sin alterar tus datos."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <InfoPanel icon={Pin} title="Organizar clases">
                <BulletList
                  items={[
                    <>
                      <strong>Fijar</strong> mantiene una clase al inicio.
                    </>,
                    <>
                      <strong>Archivo</strong> retira clases sin borrar sus
                      datos.
                    </>,
                    'La búsqueda y el filtro por periodo funcionan en ambas secciones.',
                    'Puedes restaurar una clase archivada cuando la necesites.',
                  ]}
                />
              </InfoPanel>

              <InfoPanel icon={FileDown} title="Reportes y respaldo">
                <BulletList
                  items={[
                    'Exporta una clase, parcial, evaluación o estudiante en PDF o CSV.',
                    'Crea copias de seguridad desde Ajustes y restáuralas cuando quieras.',
                    'La restauración se aplica al reiniciar y conserva la base anterior.',
                    'Los archivos originales se conservan junto a tus datos.',
                  ]}
                />
              </InfoPanel>
            </div>
          </GuideSection>

          <GuideSection
            id="faq"
            icon={HelpCircle}
            title="Preguntas frecuentes"
            description="Lo que más se pregunta al importar, reimportar y respaldar."
          >
            <Card>
              <CardContent className="grid gap-2 p-4 xl:grid-cols-2">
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
                <Faq
                  question="¿Cómo paso mis datos a otro equipo?"
                  answer="Crea una copia en Ajustes, ábrela en el otro equipo y confirma la restauración. PNA reinicia para aplicar la copia y conserva un respaldo de la base anterior."
                />
                <Faq
                  question="¿PNA necesita internet?"
                  answer="No. Todo se procesa y se guarda en tu equipo; los archivos no se envían a ningún servicio."
                />
              </CardContent>
            </Card>

            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
              <HelpCircle size={14} className="mt-0.5 shrink-0" />
              Si algo no coincide con el sistema académico, revisa el archivo
              original desde la clase o consulta a soporte.
            </p>
          </GuideSection>
        </div>
      </div>
    </div>
  );
}

function useActiveSection() {
  const [active, setActive] = useState<string>(SECTIONS[0].id);

  useEffect(() => {
    const update = () => {
      const atBottom =
        Math.ceil(window.innerHeight + window.scrollY) >=
        document.documentElement.scrollHeight - 8;

      if (atBottom) {
        setActive(SECTIONS[SECTIONS.length - 1].id);
        return;
      }

      let current: string = SECTIONS[0].id;
      for (const section of SECTIONS) {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= 140) {
          current = section.id;
        }
      }
      setActive(current);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return [active, setActive] as const;
}

function GuideSection({
  id,
  icon: Icon,
  title,
  description,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100">
          <Icon size={17} />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight tracking-tight text-slate-900">
            {title}
          </h2>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {children}
    </section>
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
    <div className="p-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
          {number}
        </div>
        <div className="font-bold text-slate-900">{title}</div>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-slate-500">{text}</p>
    </div>
  );
}

function Fact({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <Badge variant="outline" className="shrink-0 bg-white">
          {value}
        </Badge>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}

function AttendanceSymbol({
  symbol,
  label,
  className,
}: {
  symbol: string;
  label: string;
  className: string;
}) {
  return (
    <div className={cn('rounded-lg px-3 py-2.5', className)}>
      <div className="text-lg font-black leading-none">{symbol}</div>
      <div className="mt-1 text-[10px] font-semibold">{label}</div>
    </div>
  );
}

function DefRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="px-3.5 py-3">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-xs leading-relaxed text-slate-600">
        {children}
      </dd>
    </div>
  );
}

function StatusGroup({
  title,
  description,
  note,
  className,
  children,
}: {
  title: string;
  description: string;
  note?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={className}>
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-bold text-slate-900">
          {title}
        </CardTitle>
        <CardDescription className="text-[11px] leading-relaxed">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="divide-y divide-slate-100 px-4 pb-3 pt-1">
        {children}
        {note ? (
          <p className="pt-3 text-[11px] leading-relaxed text-slate-500">
            {note}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

const STATUS_TONES = {
  'emerald-strong': 'border-emerald-200 bg-emerald-100 text-emerald-900',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  orange: 'border-orange-200 bg-orange-50 text-orange-800',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
  slate: 'border-slate-200 bg-slate-50 text-slate-500',
} as const;

function StatusRow({
  status,
  tone,
  children,
}: {
  status: string;
  tone: keyof typeof STATUS_TONES;
  children: ReactNode;
}) {
  return (
    <div className="py-2.5">
      <Badge
        variant="outline"
        className={cn('px-2 py-0', STATUS_TONES[tone])}
      >
        {status}
      </Badge>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
        {children}
      </p>
    </div>
  );
}

function InfoPanel({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="p-5 pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Icon size={16} />
          </span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5 pt-0">{children}</CardContent>
    </Card>
  );
}

function BulletList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-2">
          <Check
            size={14}
            className="mt-0.5 shrink-0 text-emerald-600"
            aria-hidden
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Faq({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 open:bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
        {question}
        <ChevronDown
          size={16}
          className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
        />
      </summary>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">{answer}</p>
    </details>
  );
}
