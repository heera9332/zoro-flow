export interface KanbanColumnConfig {
  label: string
  value: string
  visible: boolean
  isDefault?: boolean
}

export const KANBAN_PREFERENCES_KEY = 'tasks-kanban-board'

export const DEFAULT_TASK_COLUMNS: KanbanColumnConfig[] = [
  { label: 'To Do', value: 'todo', visible: true, isDefault: true },
  { label: 'In Progress', value: 'in-progress', visible: true, isDefault: true },
  { label: 'Completed', value: 'completed', visible: true, isDefault: true },
]

export function slugifyColumnStatus(label: string): string {
  return label
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
