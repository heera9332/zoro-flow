'use client'

import { Link, toast, useAuth, useConfig, useListQuery } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DndProvider, useDrag, useDrop } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'
import {
  DEFAULT_TASK_COLUMNS,
  KANBAN_PREFERENCES_KEY,
  type KanbanColumnConfig,
  slugifyColumnStatus,
} from '../constants'
import './TaskKanbanBoard.scss'

const TASK_CARD_TYPE = 'TASK_CARD'
const DEFAULT_COLUMN_LIMIT = 20
const COLUMN_LIMIT_OPTIONS = [10, 20, 50, 0] as const
const LOCAL_COLUMNS_STORAGE_KEY = 'zoroflow.tasks.kanbanColumns'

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
  status: string
  priority: TaskPriority
  order?: number | null
  dueDate?: string | null
  estimatedHours?: number | null
  loggedHours?: number | null
  project?: PopulatedRef | string | number | null
  assignee?: PopulatedRef | string | number | null
  category?: PopulatedRef | string | number | null
}

interface DragTaskItem {
  id: string | number
  status: string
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

function formatStatusLabel(value: string): string {
  return value
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function normalizeColumnConfigs(rawColumns: unknown): KanbanColumnConfig[] {
  const defaultMap = new Map(DEFAULT_TASK_COLUMNS.map((c) => [c.value, c]))
  const result: KanbanColumnConfig[] = []
  const seen = new Set<string>()

  if (Array.isArray(rawColumns)) {
    for (const item of rawColumns) {
      if (!item || typeof item !== 'object') continue
      const candidate = item as Partial<KanbanColumnConfig>
      const value = typeof candidate.value === 'string' ? candidate.value.trim() : ''
      if (!value || seen.has(value)) continue
      seen.add(value)
      const def = defaultMap.get(value)
      result.push({
        value,
        label:
          typeof candidate.label === 'string' && candidate.label.trim()
            ? candidate.label.trim()
            : def?.label || formatStatusLabel(value),
        visible: typeof candidate.visible === 'boolean' ? candidate.visible : true,
        isDefault: Boolean(def),
      })
    }
  }

  for (const def of DEFAULT_TASK_COLUMNS) {
    if (!seen.has(def.value)) {
      result.push({ ...def })
      seen.add(def.value)
    }
  }

  return result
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

function formatDueDate(
  value: string | null | undefined,
  status: string
): {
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
  onHideColumn,
  onOpenCreate,
  onShowMore,
  savingIds,
  tasks,
  visibleLimit,
}: {
  adminRoute: string
  canEdit: boolean
  column: KanbanColumnConfig
  creatingError: string | null
  hasCreatePermission: boolean
  isAdding: boolean
  isSubmittingCreate: boolean
  onCancelCreate: () => void
  onCreateTask: (status: string, draft: InlineTaskDraft) => Promise<void>
  onDropOnCard: (draggedId: string | number, targetTask: TaskRecord) => void
  onDropOnColumn: (draggedId: string | number, targetStatus: string) => void
  onHideColumn: (status: string) => void
  onOpenCreate: (status: string) => void
  onShowMore: (status: string) => void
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

        <div className="task-kanban-column__header-actions">
          <span className="task-kanban-column__count">{tasks.length}</span>
          <button
            aria-label={`Hide ${column.label} column`}
            className="task-kanban-column__hide-btn"
            onClick={() => onHideColumn(column.value)}
            title={`Hide ${column.label}`}
            type="button"
          >
            ×
          </button>
        </div>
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

function AddColumnRail({
  onAddColumn,
}: {
  onAddColumn: (label: string) => { error?: string; ok: boolean }
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = onAddColumn(label)
    if (!result.ok) {
      setError(result.error || 'Could not add column')
      return
    }
    setLabel('')
    setError(null)
    setIsOpen(false)
  }

  if (!isOpen) {
    return (
      <div className="task-kanban__add-column-rail">
        <button
          className="task-kanban__add-column-btn"
          onClick={() => {
            setError(null)
            setIsOpen(true)
          }}
          type="button"
        >
          <span>+ Add column</span>
        </button>
      </div>
    )
  }

  return (
    <div className="task-kanban__add-column-rail">
      <form className="task-kanban-inline-form" onSubmit={handleSubmit}>
        <input
          aria-label="New column name"
          autoFocus
          className="task-kanban-inline-form__input"
          maxLength={48}
          onChange={(e) => {
            setLabel(e.target.value)
            if (error) setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              setIsOpen(false)
              setError(null)
            }
          }}
          placeholder="Column name (e.g. In Review)"
          type="text"
          value={label}
        />
        {error && (
          <div className="task-kanban-inline-form__error" role="alert">
            {error}
          </div>
        )}
        <div className="task-kanban-inline-form__actions">
          <button
            className="task-kanban-inline-form__submit"
            disabled={!label.trim()}
            type="submit"
          >
            Add Column
          </button>
          <button
            className="task-kanban-inline-form__cancel"
            onClick={() => {
              setIsOpen(false)
              setError(null)
            }}
            type="button"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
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
  } = useConfig()
  const { query } = useListQuery()

  const canUpdateTasks = Boolean(permissions?.collections?.tasks?.update)

  const [columnConfigs, setColumnConfigs] = useState<KanbanColumnConfig[]>(DEFAULT_TASK_COLUMNS)
  const [tasks, setTasks] = useState<TaskRecord[]>([])
  const [totalDocs, setTotalDocs] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [onlyMyTasks, setOnlyMyTasks] = useState<boolean>(false)
  const [savingIds, setSavingIds] = useState<Set<string>>(() => new Set())
  const [refreshTick, setRefreshTick] = useState<number>(0)
  const [columnLimit, setColumnLimit] = useState<number>(DEFAULT_COLUMN_LIMIT)
  const [columnExtraLimits, setColumnExtraLimits] = useState<Record<string, number>>({})
  const [addingColumn, setAddingColumn] = useState<string | null>(null)
  const [isCreatingTask, setIsCreatingTask] = useState<boolean>(false)
  const [creatingError, setCreatingError] = useState<string | null>(null)
  const [isColumnsMenuOpen, setIsColumnsMenuOpen] = useState<boolean>(false)
  const [popoverColumnName, setPopoverColumnName] = useState<string>('')
  const [popoverColumnError, setPopoverColumnError] = useState<string | null>(null)

  const columnsMenuRef = useRef<HTMLDivElement | null>(null)

  const queryWhere = query?.where
  const userId = user?.id
  const searchQuery = typeof query?.search === 'string' ? query.search.trim() : ''

  // Close Columns popover on outside click or Escape
  useEffect(() => {
    if (!isColumnsMenuOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (columnsMenuRef.current && !columnsMenuRef.current.contains(event.target as Node)) {
        setIsColumnsMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsColumnsMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isColumnsMenuOpen])

  // Load saved column config from Payload preferences (with localStorage fallback)
  useEffect(() => {
    let cancelled = false

    const loadColumnPreferences = async () => {
      try {
        const res = await fetch(`${apiRoute}/payload-preferences/${KANBAN_PREFERENCES_KEY}`, {
          credentials: 'include',
        })
        if (res.ok) {
          const data = (await res.json()) as {
            value?: { columns?: unknown }
          }
          if (!cancelled && Array.isArray(data?.value?.columns)) {
            const normalized = normalizeColumnConfigs(data.value.columns)
            setColumnConfigs(normalized)
            try {
              window.localStorage.setItem(LOCAL_COLUMNS_STORAGE_KEY, JSON.stringify(normalized))
            } catch {
              // Ignore local storage errors
            }
            return
          }
        }
      } catch {
        // Fallback to localStorage below
      }

      if (!cancelled) {
        try {
          const stored = window.localStorage.getItem(LOCAL_COLUMNS_STORAGE_KEY)
          if (stored) {
            const parsed: unknown = JSON.parse(stored)
            if (Array.isArray(parsed)) {
              setColumnConfigs(normalizeColumnConfigs(parsed))
            }
          }
        } catch {
          // Ignore malformed localStorage
        }
      }
    }

    void loadColumnPreferences()
    return () => {
      cancelled = true
    }
  }, [apiRoute])

  const persistColumnConfigs = useCallback(
    (nextColumns: KanbanColumnConfig[]) => {
      setColumnConfigs(nextColumns)
      try {
        window.localStorage.setItem(LOCAL_COLUMNS_STORAGE_KEY, JSON.stringify(nextColumns))
      } catch {
        // Ignore storage write errors
      }

      void fetch(`${apiRoute}/payload-preferences/${KANBAN_PREFERENCES_KEY}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          value: { columns: nextColumns },
        }),
      }).catch(() => {
        // Silently keep local state/localStorage if offline
      })
    },
    [apiRoute]
  )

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

  // Merge user-configured columns with any extra statuses present in loaded tasks
  const allColumns = useMemo(() => {
    const known = new Set(columnConfigs.map((c) => c.value))
    const merged = [...columnConfigs]

    for (const task of tasks) {
      const status = typeof task.status === 'string' ? task.status.trim() : ''
      if (status && !known.has(status)) {
        known.add(status)
        merged.push({
          label: formatStatusLabel(status),
          value: status,
          visible: true,
          isDefault: false,
        })
      }
    }

    return merged
  }, [columnConfigs, tasks])

  const visibleColumns = useMemo(
    () => allColumns.filter((col) => col.visible),
    [allColumns]
  )

  const tasksByStatus = useMemo(() => {
    const grouped: Record<string, TaskRecord[]> = {}
    for (const col of allColumns) {
      grouped[col.value] = []
    }

    for (const task of tasks) {
      const status = typeof task.status === 'string' ? task.status.trim() : 'todo'
      if (!grouped[status]) {
        grouped[status] = []
      }
      grouped[status].push(task)
    }

    for (const key of Object.keys(grouped)) {
      grouped[key].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    }

    return grouped
  }, [allColumns, tasks])

  const handleToggleColumn = useCallback(
    (statusValue: string) => {
      const next = allColumns.map((col) =>
        col.value === statusValue ? { ...col, visible: !col.visible } : col
      )
      persistColumnConfigs(next)
    },
    [allColumns, persistColumnConfigs]
  )

  const handleHideColumn = useCallback(
    (statusValue: string) => {
      const next = allColumns.map((col) =>
        col.value === statusValue ? { ...col, visible: false } : col
      )
      persistColumnConfigs(next)
    },
    [allColumns, persistColumnConfigs]
  )

  const handleAddColumn = useCallback(
    (rawLabel: string): { error?: string; ok: boolean } => {
      const label = rawLabel.trim()
      if (!label) {
        return { ok: false, error: 'Column name is required' }
      }

      const value = slugifyColumnStatus(label)
      if (!value) {
        return { ok: false, error: 'Enter letters or numbers for the column name' }
      }

      const existing = allColumns.find((col) => col.value === value)
      if (existing) {
        if (!existing.visible) {
          const next = allColumns.map((col) =>
            col.value === value ? { ...col, visible: true } : col
          )
          persistColumnConfigs(next)
          toast.success(`"${existing.label}" column shown`)
          return { ok: true }
        }
        return { ok: false, error: `"${existing.label}" column already exists` }
      }

      const next: KanbanColumnConfig[] = [
        ...allColumns,
        {
          label,
          value,
          visible: true,
          isDefault: false,
        },
      ]
      persistColumnConfigs(next)
      toast.success(`Added "${label}" column`)
      return { ok: true }
    },
    [allColumns, persistColumnConfigs]
  )

  const handleRemoveCustomColumn = useCallback(
    (statusValue: string) => {
      const count = tasksByStatus[statusValue]?.length ?? 0
      if (count > 0) {
        toast.error('Move or delete tasks in this column before removing it')
        return
      }
      const next = allColumns.filter((col) => col.isDefault || col.value !== statusValue)
      persistColumnConfigs(next)
      toast.success('Column removed')
    },
    [allColumns, persistColumnConfigs, tasksByStatus]
  )

  const handleResetColumns = useCallback(() => {
    const customWithTasks = allColumns.filter(
      (col) => !col.isDefault && (tasksByStatus[col.value]?.length ?? 0) > 0
    )
    const next = [
      ...DEFAULT_TASK_COLUMNS.map((c) => ({ ...c, visible: true })),
      ...customWithTasks.map((c) => ({ ...c, visible: true })),
    ]
    persistColumnConfigs(next)
    toast.success('Reset to default columns')
  }, [allColumns, persistColumnConfigs, tasksByStatus])

  const persistTaskMove = useCallback(
    async (taskId: string | number, nextStatus: string, nextOrder: number) => {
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
    (draggedId: string | number, targetStatus: string) => {
      const currentTask = tasks.find((t) => String(t.id) === String(draggedId))
      if (!currentTask || currentTask.status === targetStatus) return

      const columnTasks = tasksByStatus[targetStatus] || []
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

  const handleOpenCreate = useCallback((status: string) => {
    setCreatingError(null)
    setAddingColumn(status)
  }, [])

  const handleCancelCreate = useCallback(() => {
    setCreatingError(null)
    setAddingColumn(null)
  }, [])

  const handleShowMoreInColumn = useCallback((status: string) => {
    setColumnExtraLimits((prev) => ({
      ...prev,
      [status]: (prev[status] ?? 0) + DEFAULT_COLUMN_LIMIT,
    }))
  }, [])

  const handleCreateTask = useCallback(
    async (status: string, draft: InlineTaskDraft) => {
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
              {tasks.length === 1 ? 'task' : 'tasks'} across {visibleColumns.length} of{' '}
              {allColumns.length} columns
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
                  setColumnExtraLimits({})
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

            <div className="task-kanban__columns-menu-wrap" ref={columnsMenuRef}>
              <button
                aria-expanded={isColumnsMenuOpen}
                aria-haspopup="true"
                className={
                  isColumnsMenuOpen
                    ? 'task-kanban__toggle-btn task-kanban__toggle-btn--active'
                    : 'task-kanban__toggle-btn'
                }
                onClick={() => {
                  setPopoverColumnError(null)
                  setIsColumnsMenuOpen((prev) => !prev)
                }}
                type="button"
              >
                Columns ({visibleColumns.length}/{allColumns.length})
              </button>

              {isColumnsMenuOpen && (
                <div
                  aria-label="Manage Kanban columns"
                  className="task-kanban__columns-popover"
                  role="dialog"
                >
                  <div className="task-kanban__columns-popover-header">
                    <span className="task-kanban__columns-popover-title">Toggle columns</span>
                    <button
                      className="task-kanban__columns-reset-btn"
                      onClick={handleResetColumns}
                      type="button"
                    >
                      Reset
                    </button>
                  </div>

                  <div className="task-kanban__columns-list">
                    {allColumns.map((col) => {
                      const count = tasksByStatus[col.value]?.length ?? 0
                      return (
                        <div className="task-kanban__columns-item" key={col.value}>
                          <label className="task-kanban__columns-checkbox-label">
                            <input
                              checked={col.visible}
                              onChange={() => handleToggleColumn(col.value)}
                              type="checkbox"
                            />
                            <span
                              aria-hidden="true"
                              className={`task-kanban-column__dot task-kanban-column__dot--${col.value}`}
                            />
                            <span className="task-kanban__columns-item-name">{col.label}</span>
                            <span className="task-kanban__columns-item-count">{count}</span>
                          </label>

                          {!col.isDefault && (
                            <button
                              aria-label={`Remove ${col.label} column`}
                              className="task-kanban__columns-remove-btn"
                              disabled={count > 0}
                              onClick={() => handleRemoveCustomColumn(col.value)}
                              title={
                                count > 0
                                  ? 'Move or delete tasks in this column before removing'
                                  : 'Remove custom column'
                              }
                              type="button"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  <form
                    className="task-kanban__columns-add-form"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const res = handleAddColumn(popoverColumnName)
                      if (!res.ok) {
                        setPopoverColumnError(res.error || 'Could not add column')
                        return
                      }
                      setPopoverColumnName('')
                      setPopoverColumnError(null)
                    }}
                  >
                    <input
                      aria-label="Add new column name"
                      className="task-kanban-inline-form__input"
                      maxLength={48}
                      onChange={(e) => {
                        setPopoverColumnName(e.target.value)
                        if (popoverColumnError) setPopoverColumnError(null)
                      }}
                      placeholder="New column name..."
                      type="text"
                      value={popoverColumnName}
                    />
                    <button
                      className="task-kanban-inline-form__submit"
                      disabled={!popoverColumnName.trim()}
                      type="submit"
                    >
                      Add
                    </button>
                  </form>
                  {popoverColumnError && (
                    <div className="task-kanban-inline-form__error" role="alert">
                      {popoverColumnError}
                    </div>
                  )}
                </div>
              )}
            </div>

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
        ) : visibleColumns.length === 0 ? (
          <div className="task-kanban__state">
            <span className="task-kanban__state-title">All columns are hidden</span>
            <button
              className="task-kanban__toggle-btn"
              onClick={handleResetColumns}
              type="button"
            >
              Show default columns
            </button>
          </div>
        ) : (
          <div className="task-kanban__board">
            {visibleColumns.map((column) => {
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
                  onHideColumn={handleHideColumn}
                  onOpenCreate={handleOpenCreate}
                  onShowMore={handleShowMoreInColumn}
                  savingIds={savingIds}
                  tasks={tasksByStatus[column.value] || []}
                  visibleLimit={effectiveLimit}
                />
              )
            })}

            <AddColumnRail onAddColumn={handleAddColumn} />
          </div>
        )}
      </div>
    </DndProvider>
  )
}
