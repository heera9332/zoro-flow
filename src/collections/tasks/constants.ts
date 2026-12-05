export interface KanbanColumnConfig {
  id?: string | number
  label: string
  value: string
  order: number
  visible: boolean
  color: string
  isDefault?: boolean
}

export interface TaskStatusDoc {
  id: string | number
  name: string
  slug: string
  order?: number | null
  isVisible?: boolean | null
  color?: string | null
  isSystem?: boolean | null
}

export const DEFAULT_TASK_COLUMNS: KanbanColumnConfig[] = [
  {
    label: 'To Do',
    value: 'todo',
    order: 0,
    visible: true,
    color: '#64748B',
    isDefault: true,
  },
  {
    label: 'In Progress',
    value: 'in-progress',
    order: 1,
    visible: true,
    color: '#F59E0B',
    isDefault: true,
  },
  {
    label: 'Completed',
    value: 'completed',
    order: 2,
    visible: true,
    color: '#22C55E',
    isDefault: true,
  },
]

export function slugifyColumnStatus(label: string): string {
  return label
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
