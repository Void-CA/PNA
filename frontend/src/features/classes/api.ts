import { call } from '@/shared/api/invoke';

import type { ClassDetail, ClassListItem } from './contracts/class';
import type { PartialStatus } from './contracts/analytics';
import type { ClassScope } from './contracts/selection';

export function listClasses(scope: ClassScope = 'active'): Promise<ClassListItem[]> {
  return call<ClassListItem[]>('list_classes', { scope });
}

export function setClassPinned(classGroupId: number, pinned: boolean): Promise<void> {
  return call<void>('set_class_pinned', {
    class_group_id: classGroupId,
    pinned,
  });
}

export function setClassArchived(classGroupId: number, archived: boolean): Promise<void> {
  return call<void>('set_class_archived', {
    class_group_id: classGroupId,
    archived,
  });
}

export function touchClass(classGroupId: number): Promise<void> {
  return call<void>('touch_class', { class_group_id: classGroupId });
}

export function getClass(classGroupId: number): Promise<ClassDetail> {
  return call<ClassDetail>('get_class', { class_group_id: classGroupId });
}

export function deleteClass(classGroupId: number): Promise<void> {
  return call<void>('delete_class', { class_group_id: classGroupId });
}

export function updatePartial(
  partialId: number,
  status: PartialStatus,
  plannedTotal: number | null,
): Promise<void> {
  return call<void>('update_partial', {
    partial_id: partialId,
    status,
    planned_total: plannedTotal,
  });
}
