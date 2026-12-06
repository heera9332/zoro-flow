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
  {
    label: 'Draft',
    value: 'draft',
    order: 3,
    visible: true,
    color: '#94A3B8',
    isDefault: true,
  },
  {
    label: 'In Draft',
    value: 'in-draft',
    order: 4,
    visible: true,
    color: '#A855F7',
    isDefault: true,
  },
  {
    label: 'Blocked',
    value: 'blocked',
    order: 5,
    visible: true,
    color: '#EF4444',
    isDefault: true,
  },
  {
    label: 'Review',
    value: 'review',
    order: 6,
    visible: true,
    color: '#3B82F6',
    isDefault: true,
  },
  {
    label: 'QA',
    value: 'qa',
    order: 7,
    visible: true,
    color: '#06B6D4',
    isDefault: true,
  },
  {
    label: 'Cancelled',
    value: 'cancelled',
    order: 8,
    visible: true,
    color: '#6B7280',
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

export interface TasksKanbanPreferences {
  visibility?: Record<string, boolean>
  order?: string[]
}

/**
 * Applies a user's personal Kanban column visibility and ordering preferences
 * onto the base task statuses without mutating global status records.
 */
export function applyKanbanPreferences(
  columns: KanbanColumnConfig[],
  prefs?: TasksKanbanPreferences | null
): KanbanColumnConfig[] {
  const visibilityMap = prefs?.visibility
  const preferredOrder = Array.isArray(prefs?.order) ? prefs.order : null
  const orderIndexMap = new Map<string, number>()

  if (preferredOrder) {
    preferredOrder.forEach((slug, idx) => {
      if (!orderIndexMap.has(slug)) {
        orderIndexMap.set(slug, idx)
      }
    })
  }

  return [...columns]
    .map((col) => {
      const hasPrefVisibility =
        visibilityMap && typeof visibilityMap[col.value] === 'boolean'
      return {
        ...col,
        visible: hasPrefVisibility ? Boolean(visibilityMap[col.value]) : col.visible,
      }
    })
    .sort((a, b) => {
      const idxA = orderIndexMap.get(a.value)
      const idxB = orderIndexMap.get(b.value)
      if (idxA !== undefined && idxB !== undefined) return idxA - idxB
      if (idxA !== undefined) return -1
      if (idxB !== undefined) return 1
      return a.order - b.order
    })
    .map((col, idx) => ({
      ...col,
      order: idx,
    }))
}
