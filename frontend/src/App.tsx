import { useCallback, useEffect, useState } from 'react';

import { DashboardLayout } from './components/layout/DashboardLayout';
import { LibraryView } from './components/views/LibraryView';
import { ImportWizard } from './components/views/ImportWizard';
import { ClassView } from './components/views/ClassView';
import { SettingsView } from './components/views/SettingsView';
import { HelpSection } from './components/views/HelpSection';
import { api } from './services/api';
import type {
  ClassListItem,
  ClassMetadata,
  CourseAnalysis,
  ImportAssignment,
} from './types/domain';

type Screen =
  | { name: 'library' }
  | { name: 'import' }
  | { name: 'class'; classGroupId: number }
  | {
      name: 'quick';
      course: CourseAnalysis;
      metadata: ClassMetadata;
      assignments: ImportAssignment[];
    }
  | { name: 'help' }
  | { name: 'settings' };

const App = () => {
  const [screen, setScreen] = useState<Screen>({ name: 'library' });
  const [classes, setClasses] = useState<ClassListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.listClasses();
      setClasses(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la biblioteca');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const openClass = (classGroupId: number) => {
    setScreen({ name: 'class', classGroupId });
  };

  const openImport = () => {
    setScreen({ name: 'import' });
  };

  const handleSaved = (classGroupId: number) => {
    loadClasses();
    setScreen({ name: 'class', classGroupId });
  };

  const handleQuickCheck = (course: { course: CourseAnalysis; metadata: ClassMetadata }, assignments: ImportAssignment[]) => {
    setScreen({
      name: 'quick',
      course: course.course,
      metadata: course.metadata,
      assignments,
    });
  };

  const handleDelete = async (classGroupId: number) => {
    try {
      await api.deleteClass(classGroupId);
      await loadClasses();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar la clase');
    }
  };

  const activeSection =
    screen.name === 'class' || screen.name === 'quick'
      ? 'class'
      : screen.name === 'help'
        ? 'help'
        : screen.name === 'settings'
          ? 'settings'
          : screen.name;

  return (
    <DashboardLayout
      activeSection={activeSection}
      onNavigate={(section) => {
        if (section === 'import') {
          openImport();
        } else if (section === 'library') {
          setScreen({ name: 'library' });
        } else if (section === 'settings') {
          setScreen({ name: 'settings' });
        } else {
          setScreen({ name: 'help' });
        }
      }}
      onImport={openImport}
    >
      {screen.name === 'library' && (
        <LibraryView
          classes={classes}
          loading={loading}
          error={error}
          onOpen={openClass}
          onImport={openImport}
          onDelete={handleDelete}
          onRefresh={loadClasses}
        />
      )}

      {screen.name === 'import' && (
        <ImportWizard
          onCancel={() => setScreen({ name: 'library' })}
          onSaved={handleSaved}
          onQuickCheck={(course, assignments) =>
            handleQuickCheck(course, assignments)
          }
          onOpenClass={openClass}
        />
      )}

      {screen.name === 'class' && (
        <ClassView
          classGroupId={screen.classGroupId}
          onBack={() => setScreen({ name: 'library' })}
          onSaved={handleSaved}
          onDeleted={() => {
            loadClasses();
            setScreen({ name: 'library' });
          }}
        />
      )}

      {screen.name === 'quick' && (
        <ClassView
          classGroupId={null}
          quickCourse={screen.course}
          quickMetadata={screen.metadata}
          quickAssignments={screen.assignments}
          onBack={() => setScreen({ name: 'library' })}
          onSaved={handleSaved}
          onDeleted={() => setScreen({ name: 'library' })}
        />
      )}

      {screen.name === 'help' && <HelpSection />}

      {screen.name === 'settings' && <SettingsView />}
    </DashboardLayout>
  );
};


export default App;
