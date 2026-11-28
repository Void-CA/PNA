import { Outlet } from 'react-router-dom';

import { ClassDataProvider } from '@/features/classes/workspace/ClassDataContext';

export function ClassDataLayout() {
  return (
    <ClassDataProvider>
      <Outlet />
    </ClassDataProvider>
  );
}
