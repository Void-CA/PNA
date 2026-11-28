import { Outlet } from 'react-router-dom';

import { ClassDataProvider } from './ClassDataContext';

export function ClassDataLayout() {
  return (
    <ClassDataProvider>
      <Outlet />
    </ClassDataProvider>
  );
}
