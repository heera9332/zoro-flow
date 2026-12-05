import type { KanbanColumnConfig } from '../constants'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface TimelinePopulatedRef {
  id: string | number
  title?: string | null
  name?: string | null
  displayName?: string | null
  email?: string | null
  slug?: string | null
}

export interface TimelineTaskRecord {
  id: string | number
  title: string
  slug?: string | null
  status: TimelinePopulatedRef | string | number
  priority: TaskPriority
  startDate?: string | null
  dueDate?: string | null
  estimatedHours?: number | null
  loggedHours?: number | null
  project?: TimelinePopulatedRef | string | number | null
  assignee?: TimelinePopulatedRef | string | number | null
}

export interface BryntumTimelineResource {
  id: string
  name: string
  eventColor?: string
}

export interface BryntumTimelineEvent {
  id: string | number
  name: string
  startDate: string
  endDate: string
  allDay?: boolean
  resourceId: string
  eventColor: string
  statusSlug: string
  priority: TaskPriority
  projectName?: string
  assigneeName: string
}

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  urgent: 'red',
  high: 'orange',
  medium: 'blue',
  low: 'green',
}

function getRefId(value: unknown): string | number | undefined {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id: string | number }).id
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }
  return undefined
}

function getRefLabel(value: unknown, fallback: string): string {
  if (value && typeof value === 'object') {
    const obj = value as TimelinePopulatedRef
    return obj.displayName || obj.name || obj.title || obj.email || fallback
  }
  return fallback
}

function resolveStatusSlug(status: TimelineTaskRecord['status'], columns: KanbanColumnConfig[]): string {
  if (status && typeof status === 'object' && 'slug' in status && status.slug) {
    return status.slug
  }
  const col = columns.find((c) => c.id !== undefined && String(c.id) === String(status))
  if (col) return col.value
  return typeof status === 'string' && status.trim() ? status.trim() : 'todo'
}

/**
 * Maps ZoroFlow tasks into Bryntum Calendar resources (assignees) and timeline events,
 * separating tasks with no start/due date into `unscheduledTasks`.
 */
export function mapTasksToTimelineData(
  tasks: TimelineTaskRecord[],
  columns: KanbanColumnConfig[] = [],
): {
  resources: BryntumTimelineResource[]
  events: BryntumTimelineEvent[]
  unscheduledTasks: TimelineTaskRecord[]
} {
  const resourceMap = new Map<string, BryntumTimelineResource>()
  const events: BryntumTimelineEvent[] = []
  const unscheduledTasks: TimelineTaskRecord[] = []

  for (const task of tasks) {
    const assigneeId = getRefId(task.assignee)
    const resourceId = assigneeId !== undefined ? String(assigneeId) : 'unassigned'
    const assigneeName =
      assigneeId !== undefined
        ? getRefLabel(task.assignee, `User #${assigneeId}`)
        : 'Unassigned'

    if (!resourceMap.has(resourceId)) {
      resourceMap.set(resourceId, {
        id: resourceId,
        name: assigneeName,
      })
    }

    const rawStart = task.startDate ? new Date(task.startDate) : null
    const rawDue = task.dueDate ? new Date(task.dueDate) : null
    const hasValidStart = Boolean(rawStart && !Number.isNaN(rawStart.getTime()))
    const hasValidDue = Boolean(rawDue && !Number.isNaN(rawDue.getTime()))

    if (!hasValidStart && !hasValidDue) {
      unscheduledTasks.push(task)
      continue
    }

    let startMs: number
    let endMs: number
    let allDay = false

    if (hasValidStart && hasValidDue) {
      startMs = rawStart!.getTime()
      endMs = rawDue!.getTime()
      if (endMs <= startMs) {
        endMs = startMs + 24 * 60 * 60 * 1000
        allDay = true
      }
    } else if (hasValidStart) {
      startMs = rawStart!.getTime()
      endMs = startMs + 24 * 60 * 60 * 1000
      allDay = true
    } else {
      startMs = rawDue!.getTime()
      endMs = startMs + 24 * 60 * 60 * 1000
      allDay = true
    }

    const statusSlug = resolveStatusSlug(task.status, columns)
    const eventColor =
      statusSlug === 'completed'
        ? 'teal'
        : PRIORITY_COLORS[task.priority] || 'blue'

    const projectName =
      task.project && typeof task.project === 'object'
        ? getRefLabel(task.project, '')
        : undefined

    events.push({
      id: task.id,
      name: task.title,
      startDate: new Date(startMs).toISOString(),
      endDate: new Date(endMs).toISOString(),
      allDay,
      resourceId,
      eventColor,
      statusSlug,
      priority: task.priority,
      projectName: projectName || undefined,
      assigneeName,
    })
  }

  // Keep Unassigned lane at the end for cleaner visual grouping
  const resources = Array.from(resourceMap.values()).sort((a, b) => {
    if (a.id === 'unassigned') return 1
    if (b.id === 'unassigned') return -1
    return a.name.localeCompare(b.name)
  })

  if (resources.length === 0) {
    resources.push({ id: 'unassigned', name: 'Unassigned' })
  }

  return {
    resources,
    events,
    unscheduledTasks,
  }
}
