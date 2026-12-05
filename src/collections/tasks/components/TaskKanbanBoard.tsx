'use client'

import { getTranslation } from '@payloadcms/translations'
import { Link, toast, useAuth, useConfig, useListQuery, useTranslation } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { DndProvider, useDrag, useDrop } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'
import './TaskKanbanBoard.scss'

const TASK_CARD_TYPE = 'TASK_CARD'
const DEFAULT_COLUMN_LIMIT = 20
const COLUMN_LIMIT_OPTIONS = [10, 20, 50, 0] as const

const ALLOWED_KANBAN_STATUSES = ['todo', 'in-progress', 'completed'] as const
type KanbanStatus = (typeof ALLOWED_KANBAN_STATUSES)[number]
type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

interface PopulatedRef {
  id: string | number
  title?: string | null
  name?: string | null
  displayName?: string | null
  email?: string | null
}

interface TaskRecord {
  id: string | number
  title: string
  slug: string
  status: KanbanStatus
  priority: 'low' | 'medium' | 'high' | 'urgent'
  order?: number | null
  dueDate?: string | null
  estimatedHours?: number | null
  loggedHours?: number | null
  project?: PopulatedRef | string | number | null
  assignee?: PopulatedRef | string | number | null
  category?: PopulatedRef | string | number | null
}

interface KanbanColumnDef {
  label: string
  value: KanbanStatus
}

interface DragTaskItem {
  id: string | number
  status: KanbanStatus
  order: number
}

interface TaskKanbanBoardProps {
  hasCreatePermission: boolean
}

interface InlineTaskDraft {
  dueDate: string
  priority: TaskPriority
  title: string
}

function buildUniqueTaskSlug(title: string, existingTasks: TaskRecord[]): string {
  const base =
    title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'task'

  const existingSlugs = new Set(existingTasks.map((t) => t.slug))
  if (!existingSlugs.has(base)) {
    return base
  }

  let candidate = `${base}-${Date.now().toString(36).slice(-4)}`
  let attempt = 2
  while (existingSlugs.has(candidate)) {
    candidate = `${base}-${Date.now().toString(36).slice(-4)}-${attempt}`
    attempt += 1
  }
  return candidate
}

function appendQueryParams(params: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null || value === '') return
  if (Array.isArray(value)) {
    value.forEach((item, idx) => appendQueryParams(params, `${key}[${idx}]`, item))
    return
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      appendQueryParams(params, `${key}[${k}]`, v)
    }
    return
  }
  params.set(key, String(value))
}

function getDisplayName(ref: PopulatedRef | string | number | null | undefined): string | null {
  if (!ref || typeof ref !== 'object') return null
  return ref.title || ref.name || ref.displayName || ref.email || null
}

function formatDueDate(value: string | null | undefined, status: KanbanStatus): {
  text: string
  overdue: boolean
} | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const isOverdue = status !== 'completed' && date.getTime() < today.getTime()

  return {
    text: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    overdue: isOverdue,
  }
}

function KanbanCard({
  adminRoute,
  canEdit,
  isSaving,
  onDropOnCard,
  task,
}: {
  adminRoute: string
  canEdit: boolean
  isSaving: boolean
  onDropOnCard: (draggedId: string | number, targetTask: TaskRecord) => void
  task: TaskRecord
}) {
  const [{ isDragging }, dragRef] = useDrag<DragTaskItem, void, { isDragging: boolean }>(
    () => ({
      type: TASK_CARD_TYPE,
      item: {
        id: task.id,
        status: task.status,
        order: task.order ?? 0,
      },
      canDrag: canEdit && !isSaving,
      collect: (monitor) => ({
        isDragging: monitor.isDragging(),
      }),
    }),
    [task.id, task.status, task.order, canEdit, isSaving]
  )

  const [{ isOverCard }, dropRef] = useDrop<DragTaskItem, void, { isOverCard: boolean }>(
    () => ({
      accept: TASK_CARD_TYPE,
      canDrop: (item) => canEdit && String(item.id) !== String(task.id),
      drop: (item, monitor) => {
        if (monitor.didDrop()) return
        onDropOnCard(item.id, task)
      },
      collect: (monitor) => ({
        isOverCard: monitor.isOver({ shallow: true }) && monitor.canDrop(),
      }),
    }),
    [canEdit, onDropOnCard, task]
  )

  const projectLabel = getDisplayName(task.project)
  const assigneeLabel = getDisplayName(task.assignee)
  const dueInfo = formatDueDate(task.dueDate, task.status)
  const taskHref = formatAdminURL({
    adminRoute,
    path: `/collections/tasks/${task.id}`,
  })

  return (
    <div
      className={[
        'task-kanban-card',
        isDragging && 'task-kanban-card--dragging',
        isOverCard && 'task-kanban-card--drop-target',
        !canEdit && 'task-kanban-card--readonly',
      ]
        .filter(Boolean)
        .join(' ')}
      ref={(node) => {
        dragRef(dropRef(node))
      }}
    >
      <div className="task-kanban-card__top">
        <div className="task-kanban-card__badges">
          <span
            className={`task-kanban-card__priority task-kanban-card__priority--${task.priority || 'medium'}`}
          >
            {task.priority || 'medium'}
          </span>
          {projectLabel && (
            <span className="task-kanban-card__project" title={projectLabel}>
              {projectLabel}
            </span>
          )}
        </div>
        {isSaving && <span className="task-kanban-card__saving">Saving...</span>}
      </div>

      <Link className="task-kanban-card__title" href={taskHref} prefetch={false}>
        {task.title}
      </Link>

      {(dueInfo || assigneeLabel) && (
        <div className="task-kanban-card__meta-row">
          <div>
            {dueInfo && (
              <span
                className={
                  dueInfo.overdue
                    ? 'task-kanban-card__due task-kanban-card__due--overdue'
                    : 'task-kanban-card__due'
                }
              >
                {dueInfo.overdue ? `Overdue · ${dueInfo.text}` : `Due ${dueInfo.text}`}
              </span>
            )}
          </div>

          {assigneeLabel && (
            <div className="task-kanban-card__assignee" title={assigneeLabel}>
              <span aria-hidden="true" className="task-kanban-card__avatar">
                {assigneeLabel.charAt(0).toUpperCase()}
              </span>
              <span className="task-kanban-card__assignee-name">{assigneeLabel}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function InlineTaskComposer({
  columnLabel,
  isSubmitting,
  onCancel,
  onSubmit,
  submitError,
}: {
  columnLabel: string
  isSubmitting: boolean
  onCancel: () => void
  onSubmit: (draft: InlineTaskDraft) => Promise<void>
  submitError: string | null
}) {
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [dueDate, setDueDate] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setLocalError('Task title is required')
      return
    }
    setLocalError(null)
    await onSubmit({ title: trimmed, priority, dueDate })
  }

  const displayedError = localError || submitError

  return (
    <form className="task-kanban-inline-form" onSubmit={(e) => void handleSubmit(e)}>
      <input
        aria-label={`New task title in ${columnLabel}`}
        autoFocus
        className="task-kanban-inline-form__input"
        disabled={isSubmitting}
        maxLength={140}
        onChange={(e) => {
          setTitle(e.target.value)
          if (localError) setLocalError(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onCancel()
          }
        }}
        placeholder={`Add task in ${columnLabel}...`}
        type="text"
        value={title}
      />

      <div className="task-kanban-inline-form__row">
        <select
          aria-label="Task priority"
          className="task-kanban-inline-form__select"
          disabled={isSubmitting}
          onChange={(e) => setPriority(e.target.value as TaskPriority)}
          value={priority}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <input
          aria-label="Due date"
          className="task-kanban-inline-form__date"
          disabled={isSubmitting}
          onChange={(e) => setDueDate(e.target.value)}
          type="date"
          value={dueDate}
        />
      </div>

      {displayedError && (
        <div className="task-kanban-inline-form__error" role="alert">
          {displayedError}
        </div>
      )}

      <div className="task-kanban-inline-form__actions">
        <button
          className="task-kanban-inline-form__submit"
          disabled={isSubmitting || !title.trim()}
          type="submit"
        >
          {isSubmitting ? 'Adding...' : 'Add'}
        </button>
        <button
          className="task-kanban-inline-form__cancel"
          disabled={isSubmitting}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

function KanbanColumn({
  adminRoute,
  canEdit,
  column,
  creatingError,
  hasCreatePermission,
  isAdding,
  isSubmittingCreate,
  onCancelCreate,
  onCreateTask,
  onDropOnCard,
  onDropOnColumn,
  onOpenCreate,
  onShowMore,
  savingIds,
  tasks,
  visibleLimit,
}: {
  adminRoute: string
  canEdit: boolean
  column: KanbanColumnDef
  creatingError: string | null
  hasCreatePermission: boolean
  isAdding: boolean
  isSubmittingCreate: boolean
  onCancelCreate: () => void
  onCreateTask: (status: KanbanStatus, draft: InlineTaskDraft) => Promise<void>
  onDropOnCard: (draggedId: string | number, targetTask: TaskRecord) => void
  onDropOnColumn: (draggedId: string | number, targetStatus: KanbanStatus) => void
  onOpenCreate: (status: KanbanStatus) => void
  onShowMore: (status: KanbanStatus) => void
  savingIds: Set<string>
  tasks: TaskRecord[]
  visibleLimit: number
}) {
  const [{ isOver }, dropRef] = useDrop<DragTaskItem, void, { isOver: boolean }>(
    () => ({
      accept: TASK_CARD_TYPE,
      canDrop: () => canEdit,
      drop: (item, monitor) => {
        if (monitor.didDrop()) return
        onDropOnColumn(item.id, column.value)
      },
      collect: (monitor) => ({
        isOver: monitor.isOver({ shallow: true }) && monitor.canDrop(),
      }),
    }),
    [canEdit, column.value, onDropOnColumn]
  )

  const visibleTasks = visibleLimit > 0 ? tasks.slice(0, visibleLimit) : tasks
  const hiddenCount = Math.max(0, tasks.length - visibleTasks.length)

  return (
    <section
      aria-label={column.label}
      className={isOver ? 'task-kanban-column task-kanban-column--over' : 'task-kanban-column'}
      data-status={column.value}
      ref={(node) => {
        dropRef(node)
      }}
    >
      <header className="task-kanban-column__header">
        <div className="task-kanban-column__title-wrap">
          <span
            aria-hidden="true"
            className={`task-kanban-column__dot task-kanban-column__dot--${column.value}`}
          />
          <h2 className="task-kanban-column__title">{column.label}</h2>
        </div>
        <span className="task-kanban-column__count">{tasks.length}</span>
      </header>

      <div className="task-kanban-column__cards">
        {visibleTasks.length === 0 && !isAdding ? (
          <div className="task-kanban-column__empty">
            {isOver ? `Drop here to move to ${column.label}` : `No tasks in ${column.label}`}
          </div>
        ) : (
          visibleTasks.map((task) => (
            <KanbanCard
              adminRoute={adminRoute}
              canEdit={canEdit}
              isSaving={savingIds.has(String(task.id))}
              key={String(task.id)}
              onDropOnCard={onDropOnCard}
              task={task}
            />
          ))
        )}

        {hiddenCount > 0 && (
          <button
            className="task-kanban-column__show-more"
            onClick={() => onShowMore(column.value)}
            type="button"
          >
            Show {Math.min(hiddenCount, DEFAULT_COLUMN_LIMIT)} more ({hiddenCount} hidden)
          </button>
        )}
      </div>

      {hasCreatePermission && (
        <div className="task-kanban-column__footer">
          {isAdding ? (
            <InlineTaskComposer
              columnLabel={column.label}
              isSubmitting={isSubmittingCreate}
              onCancel={onCancelCreate}
              onSubmit={(draft) => onCreateTask(column.value, draft)}
              submitError={creatingError}
            />
          ) : (
            <button
              className="task-kanban-column__add-link"
              onClick={() => onOpenCreate(column.value)}
              type="button"
            >
              <span>+ Add task</span>
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function TaskKanbanBoard({
  hasCreatePermission,
}: TaskKanbanBoardProps): React.ReactElement {
  const { permissions, user } = useAuth()
  const {
    config: {
      routes: { admin: adminRoute, api: apiRoute = '/api' },
    },
    getEntityConfig,
  } = useConfig()
  const { i18n } = useTranslation()
  const { query } = useListQuery()

  const tasksConfig = getEntityConfig({ collectionSlug: 'tasks' })
  const canUpdateTasks = Boolean(permissions?.collections?.tasks?.update)

  // Dynamically build the 3 status columns from the tasks collection schema
  const columns = useMemo<KanbanColumnDef[]>(() => {
    const statusField = tasksConfig?.fields?.find(
      (f) => 'name' in f && f.name === 'status' && f.type === 'select'
    )
    const rawOptions =
      statusField && 'options' in statusField && Array.isArray(statusField.options)
        ? statusField.options
        : []

    const dynamicCols: KanbanColumnDef[] = []
    for (const opt of rawOptions) {
      const value = typeof opt === 'string' ? opt : opt.value
      if ((ALLOWED_KANBAN_STATUSES as readonly string[]).includes(value)) {
        const translated = typeof opt === 'string' ? opt : getTranslation(opt.label, i18n)
        const label = typeof translated === 'string' && translated.length > 0 ? translated : String(value)
        dynamicCols.push({
          label,
          value: value as KanbanStatus,
        })
      }
    }

    if (dynamicCols.length === 3) {
      return dynamicCols
    }

    return [
      { label: 'To Do', value: 'todo' },
      { label: 'In Progress', value: 'in-progress' },
      { label: 'Completed', value: 'completed' },
    ]
  }, [i18n, tasksConfig?.fields])

  const [tasks, setTasks] = useState<TaskRecord[]>([])
  const [totalDocs, setTotalDocs] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [onlyMyTasks, setOnlyMyTasks] = useState<boolean>(false)
  const [savingIds, setSavingIds] = useState<Set<string>>(() => new Set())
  const [refreshTick, setRefreshTick] = useState<number>(0)
  const [columnLimit, setColumnLimit] = useState<number>(DEFAULT_COLUMN_LIMIT)
  const [columnExtraLimits, setColumnExtraLimits] = useState<Record<KanbanStatus, number>>({
    todo: 0,
    'in-progress': 0,
    completed: 0,
  })
  const [addingColumn, setAddingColumn] = useState<KanbanStatus | null>(null)
  const [isCreatingTask, setIsCreatingTask] = useState<boolean>(false)
  const [creatingError, setCreatingError] = useState<string | null>(null)

  const queryWhere = query?.where
  const userId = user?.id
  const searchQuery = typeof query?.search === 'string' ? query.search.trim() : ''

  useEffect(() => {
    let cancelled = false

    const loadTasks = async () => {
      try {
        const params = new URLSearchParams({
          depth: '1',
          limit: '200',
          sort: 'order,-updatedAt',
        })

        const andClauses: unknown[] = []
        if (queryWhere && typeof queryWhere === 'object' && Object.keys(queryWhere).length > 0) {
          andClauses.push(queryWhere)
        }
        if (searchQuery) {
          andClauses.push({
            or: [{ title: { contains: searchQuery } }, { slug: { contains: searchQuery } }],
          })
        }
        if (onlyMyTasks && userId) {
          andClauses.push({ assignee: { equals: userId } })
        }

        if (andClauses.length === 1) {
          appendQueryParams(params, 'where', andClauses[0])
        } else if (andClauses.length > 1) {
          appendQueryParams(params, 'where', { and: andClauses })
        }

        const res = await fetch(`${apiRoute}/tasks?${params.toString()}`, {
          credentials: 'include',
        })
        if (!res.ok) {
          throw new Error(`Failed to fetch tasks (${res.status})`)
        }
        const data = (await res.json()) as { docs?: TaskRecord[]; totalDocs?: number }
        if (!cancelled) {
          const docs = Array.isArray(data.docs) ? data.docs : []
          setTasks(docs)
          setTotalDocs(typeof data.totalDocs === 'number' ? data.totalDocs : docs.length)
          setError(null)
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load tasks')
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadTasks()
    return () => {
      cancelled = true
    }
  }, [apiRoute, onlyMyTasks, queryWhere, refreshTick, searchQuery, userId])

  const triggerRefresh = useCallback(() => {
    setIsLoading(true)
    setError(null)
    setRefreshTick((prev) => prev + 1)
  }, [])

  const tasksByStatus = useMemo(() => {
    const grouped: Record<KanbanStatus, TaskRecord[]> = {
      todo: [],
      'in-progress': [],
      completed: [],
    }

    for (const task of tasks) {
      if (task.status in grouped) {
        grouped[task.status].push(task)
      }
    }

    for (const key of ALLOWED_KANBAN_STATUSES) {
      grouped[key].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    }

    return grouped
  }, [tasks])

  const persistTaskMove = useCallback(
    async (taskId: string | number, nextStatus: KanbanStatus, nextOrder: number) => {
      const idKey = String(taskId)
      const previousSnapshot = tasks
      const currentTask = tasks.find((t) => String(t.id) === idKey)
      if (!currentTask) return
      if (currentTask.status === nextStatus && (currentTask.order ?? 0) === nextOrder) {
        return
      }

      setSavingIds((prev) => new Set(prev).add(idKey))
      setTasks((prev) =>
        prev.map((t) =>
          String(t.id) === idKey ? { ...t, status: nextStatus, order: nextOrder } : t
        )
      )

      try {
        const res = await fetch(`${apiRoute}/tasks/${taskId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: nextStatus,
            order: nextOrder,
          }),
        })

        if (!res.ok) {
          let errMsg = 'Unable to update task status'
          try {
            const errBody = (await res.json()) as {
              errors?: Array<{ message?: string }>
              message?: string
            }
            errMsg = errBody?.errors?.[0]?.message || errBody?.message || errMsg
          } catch {
            // Keep default message
          }
          throw new Error(errMsg)
        }
      } catch (err: unknown) {
        // Roll back optimistic state on server RBAC or validation rejection
        setTasks(previousSnapshot)
        toast.error(err instanceof Error ? err.message : 'Unable to move task')
      } finally {
        setSavingIds((prev) => {
          const next = new Set(prev)
          next.delete(idKey)
          return next
        })
      }
    },
    [apiRoute, tasks]
  )

  const handleDropOnColumn = useCallback(
    (draggedId: string | number, targetStatus: KanbanStatus) => {
      const currentTask = tasks.find((t) => String(t.id) === String(draggedId))
      if (!currentTask || currentTask.status === targetStatus) return

      const columnTasks = tasksByStatus[targetStatus]
      const maxOrder = columnTasks.reduce((max, t) => Math.max(max, t.order ?? 0), 0)
      const nextOrder = columnTasks.length === 0 ? 0 : maxOrder + 1

      void persistTaskMove(draggedId, targetStatus, nextOrder)
    },
    [persistTaskMove, tasks, tasksByStatus]
  )

  const handleDropOnCard = useCallback(
    (draggedId: string | number, targetTask: TaskRecord) => {
      if (String(draggedId) === String(targetTask.id)) return
      const targetOrder = targetTask.order ?? 0
      void persistTaskMove(draggedId, targetTask.status, Math.max(0, targetOrder))
    },
    [persistTaskMove]
  )

  const handleOpenCreate = useCallback((status: KanbanStatus) => {
    setCreatingError(null)
    setAddingColumn(status)
  }, [])

  const handleCancelCreate = useCallback(() => {
    setCreatingError(null)
    setAddingColumn(null)
  }, [])

  const handleShowMoreInColumn = useCallback((status: KanbanStatus) => {
    setColumnExtraLimits((prev) => ({
      ...prev,
      [status]: (prev[status] ?? 0) + DEFAULT_COLUMN_LIMIT,
    }))
  }, [])

  const handleCreateTask = useCallback(
    async (status: KanbanStatus, draft: InlineTaskDraft) => {
      setIsCreatingTask(true)
      setCreatingError(null)

      const columnTasks = tasksByStatus[status] || []
      const maxOrder = columnTasks.reduce((max, t) => Math.max(max, t.order ?? 0), 0)
      const nextOrder = columnTasks.length === 0 ? 0 : maxOrder + 1

      const payload: Record<string, unknown> = {
        title: draft.title,
        slug: buildUniqueTaskSlug(draft.title, tasks),
        status,
        priority: draft.priority,
        order: nextOrder,
      }

      if (draft.dueDate) {
        payload.dueDate = new Date(`${draft.dueDate}T00:00:00.000Z`).toISOString()
      }
      if (onlyMyTasks && userId) {
        payload.assignee = userId
      }

      try {
        const res = await fetch(`${apiRoute}/tasks?depth=1`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        if (!res.ok) {
          let errMsg = 'Unable to create task'
          try {
            const errBody = (await res.json()) as {
              errors?: Array<{ message?: string }>
              message?: string
            }
            errMsg = errBody?.errors?.[0]?.message || errBody?.message || errMsg
          } catch {
            // Keep fallback message
          }
          throw new Error(errMsg)
        }

        const result = (await res.json()) as { doc?: TaskRecord }
        const createdTask = result?.doc

        if (createdTask) {
          setTasks((prev) => [...prev, createdTask])
          setTotalDocs((prev) => prev + 1)

          // Ensure newly created task at bottom of truncated column is visible
          if (columnLimit > 0) {
            const effectiveLimit = columnLimit + (columnExtraLimits[status] ?? 0)
            if (columnTasks.length >= effectiveLimit) {
              setColumnExtraLimits((prev) => ({
                ...prev,
                [status]: columnTasks.length + 1 - columnLimit,
              }))
            }
          }
        } else {
          triggerRefresh()
        }

        setAddingColumn(null)
        toast.success('Task created')
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unable to create task'
        setCreatingError(message)
        toast.error(message)
      } finally {
        setIsCreatingTask(false)
      }
    },
    [
      apiRoute,
      columnExtraLimits,
      columnLimit,
      onlyMyTasks,
      tasks,
      tasksByStatus,
      triggerRefresh,
      userId,
    ]
  )

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="task-kanban">
        <div className="task-kanban__toolbar">
          <div className="task-kanban__toolbar-left">
            <span className="task-kanban__summary">
              {tasks.length}
              {totalDocs > tasks.length ? ` of ${totalDocs}` : ''}{' '}
              {tasks.length === 1 ? 'task' : 'tasks'} across {columns.length} columns
              {!canUpdateTasks && ' · Read-only'}
            </span>
          </div>

          <div className="task-kanban__toolbar-right">
            <label className="task-kanban__limit-control">
              <span className="task-kanban__limit-label">Per column</span>
              <select
                aria-label="Cards per column limit"
                className="task-kanban__limit-select"
                onChange={(e) => {
                  const next = Number(e.target.value)
                  setColumnLimit(Number.isFinite(next) ? next : DEFAULT_COLUMN_LIMIT)
                  setColumnExtraLimits({ todo: 0, 'in-progress': 0, completed: 0 })
                }}
                value={columnLimit}
              >
                {COLUMN_LIMIT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 0 ? 'All' : opt}
                  </option>
                ))}
              </select>
            </label>

            {userId && (
              <button
                className={
                  onlyMyTasks
                    ? 'task-kanban__toggle-btn task-kanban__toggle-btn--active'
                    : 'task-kanban__toggle-btn'
                }
                onClick={() => {
                  setIsLoading(true)
                  setOnlyMyTasks((prev) => !prev)
                }}
                type="button"
              >
                My Tasks
              </button>
            )}
            <button
              className="task-kanban__toggle-btn"
              disabled={isLoading}
              onClick={triggerRefresh}
              type="button"
            >
              {isLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {isLoading && tasks.length === 0 ? (
          <div className="task-kanban__state">
            <span className="task-kanban__state-title">Loading Kanban board...</span>
          </div>
        ) : error ? (
          <div className="task-kanban__state">
            <span className="task-kanban__state-title">{error}</span>
            <button
              className="task-kanban__toggle-btn"
              onClick={triggerRefresh}
              type="button"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="task-kanban__board">
            {columns.map((column) => {
              const effectiveLimit =
                columnLimit === 0
                  ? 0
                  : columnLimit + (columnExtraLimits[column.value] ?? 0)

              return (
                <KanbanColumn
                  adminRoute={adminRoute}
                  canEdit={canUpdateTasks}
                  column={column}
                  creatingError={addingColumn === column.value ? creatingError : null}
                  hasCreatePermission={hasCreatePermission}
                  isAdding={addingColumn === column.value}
                  isSubmittingCreate={isCreatingTask && addingColumn === column.value}
                  key={column.value}
                  onCancelCreate={handleCancelCreate}
                  onCreateTask={handleCreateTask}
                  onDropOnCard={handleDropOnCard}
                  onDropOnColumn={handleDropOnColumn}
                  onOpenCreate={handleOpenCreate}
                  onShowMore={handleShowMoreInColumn}
                  savingIds={savingIds}
                  tasks={tasksByStatus[column.value] || []}
                  visibleLimit={effectiveLimit}
                />
              )
            })}
          </div>
        )}
      </div>
    </DndProvider>
  )
}
