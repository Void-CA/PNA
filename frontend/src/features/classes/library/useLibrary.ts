import { useCallback, useEffect, useState } from 'react';

import { listClasses } from '../api';
import type { ClassListItem } from '../contracts/class';
import type { ClassScope } from '../contracts/selection';

export function useLibrary(scope: ClassScope) {
  const [classes, setClasses] = useState<ClassListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listClasses(scope);
      setClasses(result);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'No se pudo cargar la biblioteca',
      );
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  return { classes, loading, error, reload: load };
}
