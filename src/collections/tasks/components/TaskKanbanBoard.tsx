'use client'

import { Link, toast, useAuth, useConfig, useListQuery, usePreferences } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DndProvider, useDrag, useDrop } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DEFAULT_TASK_COLUMNS,
  type KanbanColumnConfig,
  type TaskStatusDoc,
  type TasksKanbanPreferences,
  applyKanbanPreferences,
  slugifyColumnStatus,
} from '../constants'
import { QuickRichTextInput } from './QuickRichTextInput'
import './TaskKanbanBoard.scss'

const TASK_CARD_TYPE = 'TASK_CARD'
const TASK_COLUMN_TYPE = 'TASK_COLUMN'
const DEFAULT_COLUMN_LIMIT = 20
const COLUMN_LIMIT_OPTIONS = [10, 20, 50, 0] as const
const KANBAN_PREFERENCES_KEY = 'tasks-kanban-columns'
const UNASSIGNED_VALUE = '__unassigned__'

type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
type TaskType = 'task' | 'bug' | 'feature'

interface AssignableUserOption {
  id: string | number
  displayName?: string | null
  email: string
}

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
  type?: TaskType | null
  status: TaskStatusDoc | string | number
  priority: TaskPriority
  order?: number | null
  dueDate?: string | null
  estimatedHours?: number | null
  loggedHours?: number | null
  project?: PopulatedRef | string | number | null
  assignee?: PopulatedRef | string | number | null
  category?: PopulatedRef | string | number | null
}

function resolveTaskStatusSlug(
  status: TaskRecord['status'],
  columns: KanbanColumnConfig[]
): string {
  if (status && typeof status === 'object' && 'slug' in status && status.slug) {
    return status.slug
  }
  const byId = columns.find((col) => col.id !== undefined && String(col.id) === String(status))
  if (byId) {
    return byId.value
  }
  return typeof status === 'string' && status.trim() ? status.trim() : 'todo'
}

interface DragTaskItem {
  id: string | number
  status: string
  order: number
}

interface DragColumnItem {
  value: string
  order: number
}

interface TaskKanbanBoardProps {
  hasCreatePermission: boolean
}

interface InlineTaskDraft {
  assignee: string
  description: Record<string, unknown> | null
  title: string
}

function formatStatusLabel(value: string): string {
  return value
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function mapStatusDocsToColumns(docs: TaskStatusDoc[]): KanbanColumnConfig[] {
  return [...docs]
    .map((doc, idx) => ({
      id: doc.id,
      label: doc.name,
      value: doc.slug,
      order: typeof doc.order === 'number' ? doc.order : idx,
      visible: doc.isVisible !== false,
      color: doc.color || '#64748B',
      isDefault: Boolean(doc.isSystem),
    }))
    .sort((a, b) => a.order - b.order)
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

  const isOverdue = status !== 'completed' && status !== 'cancelled' && date.getTime() < Date.now()

  return {
    text: date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }),
    overdue: isOverdue,
  }
}

function DragGripIcon() {
  return (
    <svg
      aria-hidden="true"
      className="task-kanban-column__grip-icon"
      fill="currentColor"
      height="14"
      viewBox="0 0 16 16"
      width="14"
    >
      <circle cx="5.5" cy="3.5" r="1.1" />
      <circle cx="10.5" cy="3.5" r="1.1" />
      <circle cx="5.5" cy="8" r="1.1" />
      <circle cx="10.5" cy="8" r="1.1" />
      <circle cx="5.5" cy="12.5" r="1.1" />
      <circle cx="10.5" cy="12.5" r="1.1" />
    </svg>
  )
}

function KanbanCard({
  adminRoute,
  canEdit,
  isSaving,
  onDropOnCard,
  statusSlug,
  task,
}: {
  adminRoute: string
  canEdit: boolean
  isSaving: boolean
  onDropOnCard: (draggedId: string | number, targetTask: TaskRecord) => void
  statusSlug: string
  task: TaskRecord
}) {
  const [{ isDragging }, dragRef] = useDrag<DragTaskItem, void, { isDragging: boolean }>(
    () => ({
      type: TASK_CARD_TYPE,
      item: {
        id: task.id,
        status: statusSlug,
        order: task.order ?? 0,
      },
      canDrag: canEdit && !isSaving,
      collect: (monitor) => ({
        isDragging: monitor.isDragging(),
      }),
    }),
    [task.id, statusSlug, task.order, canEdit, isSaving]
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
  const dueInfo = formatDueDate(task.dueDate, statusSlug)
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
          <Badge variant={task.type || 'task'}>{task.type || 'task'}</Badge>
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
  assignableUsers,
  columnLabel,
  defaultAssigneeId,
  isSubmitting,
  onCancel,
  onSubmit,
  submitError,
}: {
  assignableUsers: AssignableUserOption[]
  columnLabel: string
  defaultAssigneeId: string
  isSubmitting: boolean
  onCancel: () => void
  onSubmit: (draft: InlineTaskDraft) => Promise<void>
  submitError: string | null
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState<Record<string, unknown> | null>(null)
  const [assignee, setAssignee] = useState<string>(defaultAssigneeId)
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setLocalError('Task title is required')
      return
    }
    setLocalError(null)
    await onSubmit({ title: trimmed, description, assignee })
  }

  const displayedError = localError || submitError
  const selectValue = assignee || UNASSIGNED_VALUE

  return (
    <form
      className="box-border flex flex-col gap-2 rounded-lg border border-solid border-border bg-card p-2.5 shadow-xs"
      onSubmit={(e) => void handleSubmit(e)}
    >
      <Input
        aria-label={`New task title in ${columnLabel}`}
        autoFocus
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

      <QuickRichTextInput
        ariaLabel={`New task description in ${columnLabel}`}
        disabled={isSubmitting}
        onChange={setDescription}
      />

      <Select
        disabled={isSubmitting}
        onValueChange={(value) => setAssignee(value === UNASSIGNED_VALUE ? '' : value)}
        value={selectValue}
      >
        <SelectTrigger aria-label="Assign task to">
          <SelectValue placeholder="Assign to..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNASSIGNED_VALUE}>Unassigned</SelectItem>
          {assignableUsers.map((u) => {
            const label = u.displayName ? `${u.displayName} (${u.email})` : u.email
            return (
              <SelectItem key={String(u.id)} value={String(u.id)}>
                {label}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>

      {displayedError && (
        <div
          className="rounded-sm bg-destructive/10 px-2 py-1 text-[11.5px] leading-snug text-destructive"
          role="alert"
        >
          {displayedError}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <Button disabled={isSubmitting || !title.trim()} size="sm" type="submit">
          {isSubmitting ? 'Adding...' : 'Add'}
        </Button>
        <Button disabled={isSubmitting} onClick={onCancel} size="sm" type="button" variant="outline">
          Cancel
        </Button>
      </div>
    </form>
  )
}

function KanbanColumn({
  adminRoute,
  assignableUsers,
  canEdit,
  canReorderColumns,
  column,
  creatingError,
  defaultAssigneeId,
  hasCreatePermission,
  isAdding,
  isSubmittingCreate,
  onCancelCreate,
  onCreateTask,
  onDropColumnOnColumn,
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
  assignableUsers: AssignableUserOption[]
  canEdit: boolean
  canReorderColumns: boolean
  column: KanbanColumnConfig
  creatingError: string | null
  defaultAssigneeId: string
  hasCreatePermission: boolean
  isAdding: boolean
  isSubmittingCreate: boolean
  onCancelCreate: () => void
  onCreateTask: (status: string, draft: InlineTaskDraft) => Promise<void>
  onDropColumnOnColumn: (draggedValue: string, targetValue: string) => void
  onDropOnCard: (draggedId: string | number, targetTask: TaskRecord) => void
  onDropOnColumn: (draggedId: string | number, targetStatus: string) => void
  onHideColumn: (status: string) => void
  onOpenCreate: (status: string) => void
  onShowMore: (status: string) => void
  savingIds: Set<string>
  tasks: TaskRecord[]
  visibleLimit: number
}) {
  const [{ isOver }, dropCardRef] = useDrop<DragTaskItem, void, { isOver: boolean }>(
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

  const [{ isDraggingColumn }, dragColumnRef] = useDrag<
    DragColumnItem,
    void,
    { isDraggingColumn: boolean }
  >(
    () => ({
      type: TASK_COLUMN_TYPE,
      item: {
        value: column.value,
        order: column.order,
      },
      canDrag: canReorderColumns,
      collect: (monitor) => ({
        isDraggingColumn: monitor.isDragging(),
      }),
    }),
    [canReorderColumns, column.order, column.value]
  )

  const [{ isOverColumn }, dropColumnRef] = useDrop<
    DragColumnItem,
    void,
    { isOverColumn: boolean }
  >(
    () => ({
      accept: TASK_COLUMN_TYPE,
      canDrop: (item) => canReorderColumns && item.value !== column.value,
      drop: (item) => {
        onDropColumnOnColumn(item.value, column.value)
      },
      collect: (monitor) => ({
        isOverColumn: monitor.isOver({ shallow: true }) && monitor.canDrop(),
      }),
    }),
    [canReorderColumns, column.value, onDropColumnOnColumn]
  )

  const visibleTasks = visibleLimit > 0 ? tasks.slice(0, visibleLimit) : tasks
  const hiddenCount = Math.max(0, tasks.length - visibleTasks.length)

  return (
    <section
      aria-label={column.label}
      className={[
        'task-kanban-column',
        isOver && 'task-kanban-column--over',
        isDraggingColumn && 'task-kanban-column--col-dragging',
        isOverColumn && 'task-kanban-column--col-drop-target',
      ]
        .filter(Boolean)
        .join(' ')}
      data-status={column.value}
      ref={(node) => {
        dropColumnRef(dropCardRef(node))
      }}
    >
      <header
        className={
          canReorderColumns
            ? 'task-kanban-column__header task-kanban-column__header--draggable'
            : 'task-kanban-column__header'
        }
        ref={(node) => {
          dragColumnRef(node)
        }}
        title={canReorderColumns ? 'Drag to reorder column' : undefined}
      >
        <div className="task-kanban-column__title-wrap">
          {canReorderColumns && <DragGripIcon />}
          <span
            aria-hidden="true"
            className={`task-kanban-column__dot task-kanban-column__dot--${column.value}`}
            style={{ backgroundColor: column.color }}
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
              statusSlug={column.value}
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
              assignableUsers={assignableUsers}
              columnLabel={column.label}
              defaultAssigneeId={defaultAssigneeId}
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
  isSubmitting,
  onAddColumn,
}: {
  isSubmitting: boolean
  onAddColumn: (label: string) => Promise<{ error?: string; ok: boolean }>
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const result = await onAddColumn(label)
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
          <span>+ Add Status</span>
        </button>
      </div>
    )
  }

  return (
    <div className="task-kanban__add-column-rail">
      <form className="task-kanban-inline-form" onSubmit={(e) => void handleSubmit(e)}>
        <input
          aria-label="New column name"
          autoFocus
          className="task-kanban-inline-form__input"
          disabled={isSubmitting}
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
            disabled={isSubmitting || !label.trim()}
            type="submit"
          >
            {isSubmitting ? 'Adding...' : 'Add Column'}
          </button>
          <button
            className="task-kanban-inline-form__cancel"
            disabled={isSubmitting}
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
  const { getPreference, setPreference } = usePreferences()
  const {
    config: {
      routes: { admin: adminRoute, api: apiRoute = '/api' },
    },
  } = useConfig()
  const { query } = useListQuery()

  const canUpdateTasks = Boolean(permissions?.collections?.tasks?.update)
  const canCreateStatuses = hasCreatePermission || canUpdateTasks
  const canDeleteStatuses = Boolean(permissions?.collections?.tasks?.delete)

  const [baseColumns, setBaseColumns] = useState<KanbanColumnConfig[]>(DEFAULT_TASK_COLUMNS)
  const [userColumnPrefs, setUserColumnPrefs] = useState<TasksKanbanPreferences>({})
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
  const [isAddingNewColumn, setIsAddingNewColumn] = useState<boolean>(false)
  const [isColumnsMenuOpen, setIsColumnsMenuOpen] = useState<boolean>(false)
  const [popoverColumnName, setPopoverColumnName] = useState<string>('')
  const [popoverColumnError, setPopoverColumnError] = useState<string | null>(null)
  const [assignableUsers, setAssignableUsers] = useState<AssignableUserOption[]>([])

  const columnsMenuRef = useRef<HTMLDivElement | null>(null)

  const queryWhere = query?.where
  const userId = user?.id
  const userEmail = user?.email
  const userDisplayName =
    typeof (user as { displayName?: unknown } | null)?.displayName === 'string'
      ? (user as { displayName?: string }).displayName
      : null
  const searchQuery = typeof query?.search === 'string' ? query.search.trim() : ''

  useEffect(() => {
    if (!hasCreatePermission || !userId) return
    let cancelled = false

    const fallbackUsers: AssignableUserOption[] = userEmail
      ? [{ id: userId, displayName: userDisplayName, email: userEmail }]
      : []

    fetch(`${apiRoute}/users/mention-search`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { docs?: AssignableUserOption[]; users?: AssignableUserOption[] } | null) => {
        if (cancelled) return
        const list = Array.isArray(data?.docs)
          ? data.docs
          : Array.isArray(data?.users)
            ? data.users
            : []
        if (list.length > 0) {
          setAssignableUsers(list)
        } else if (fallbackUsers.length > 0) {
          setAssignableUsers(fallbackUsers)
        }
      })
      .catch(() => {
        if (!cancelled && fallbackUsers.length > 0) {
          setAssignableUsers(fallbackUsers)
        }
      })

    return () => {
      cancelled = true
    }
  }, [apiRoute, hasCreatePermission, userDisplayName, userEmail, userId])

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

  // Load global task statuses and the current user's personal Kanban preferences
  useEffect(() => {
    let cancelled = false

    const loadTaskStatusesAndPreferences = async () => {
      try {
        const [statusesRes, savedPrefs] = await Promise.all([
          fetch(`${apiRoute}/task-statuses?sort=order&limit=100`, {
            credentials: 'include',
          }),
          userId
            ? getPreference<TasksKanbanPreferences>(KANBAN_PREFERENCES_KEY).catch(() => null)
            : Promise.resolve(null),
        ])

        if (cancelled) return

        if (statusesRes.ok) {
          const data = (await statusesRes.json()) as { docs?: TaskStatusDoc[] }
          if (Array.isArray(data?.docs) && data.docs.length > 0) {
            setBaseColumns(mapStatusDocsToColumns(data.docs))
          }
        }

        if (savedPrefs && typeof savedPrefs === 'object') {
          setUserColumnPrefs({
            visibility:
              savedPrefs.visibility && typeof savedPrefs.visibility === 'object'
                ? savedPrefs.visibility
                : undefined,
            order: Array.isArray(savedPrefs.order) ? savedPrefs.order : undefined,
          })
        } else {
          setUserColumnPrefs({})
        }
      } catch {
        // Keep DEFAULT_TASK_COLUMNS fallback if fetch fails
      }
    }

    void loadTaskStatusesAndPreferences()
    return () => {
      cancelled = true
    }
  }, [apiRoute, getPreference, refreshTick, userId])

  const columnConfigs = useMemo(
    () => applyKanbanPreferences(baseColumns, userColumnPrefs),
    [baseColumns, userColumnPrefs]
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

  // Merge collection statuses with any unknown statuses present in fetched tasks
  const allColumns = useMemo(() => {
    const known = new Set(columnConfigs.map((c) => c.value))
    const merged = [...columnConfigs]
    let nextOrder = merged.reduce((max, c) => Math.max(max, c.order), -1) + 1

    for (const task of tasks) {
      if (task.status && typeof task.status === 'object' && 'slug' in task.status) {
        const doc = task.status
        if (doc.slug && !known.has(doc.slug)) {
          known.add(doc.slug)
          merged.push({
            id: doc.id,
            label: doc.name || formatStatusLabel(doc.slug),
            value: doc.slug,
            order: typeof doc.order === 'number' ? doc.order : nextOrder,
            visible: doc.isVisible !== false,
            color: doc.color || '#64748B',
            isDefault: Boolean(doc.isSystem),
          })
          nextOrder += 1
        }
        continue
      }
      const status = typeof task.status === 'string' ? task.status.trim() : ''
      if (status && !known.has(status) && !merged.some((c) => String(c.id) === status)) {
        known.add(status)
        merged.push({
          label: formatStatusLabel(status),
          value: status,
          order: nextOrder,
          visible: true,
          color: '#64748B',
          isDefault: false,
        })
        nextOrder += 1
      }
    }

    return merged.sort((a, b) => a.order - b.order)
  }, [columnConfigs, tasks])

  const visibleColumns = useMemo(() => allColumns.filter((col) => col.visible), [allColumns])

  const tasksByStatus = useMemo(() => {
    const grouped: Record<string, TaskRecord[]> = {}
    for (const col of allColumns) {
      grouped[col.value] = []
    }

    for (const task of tasks) {
      const statusSlug = resolveTaskStatusSlug(task.status, allColumns)
      if (!grouped[statusSlug]) {
        grouped[statusSlug] = []
      }
      grouped[statusSlug].push(task)
    }

    for (const key of Object.keys(grouped)) {
      grouped[key].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    }

    return grouped
  }, [allColumns, tasks])

  const persistColumnVisibility = useCallback(
    async (col: KanbanColumnConfig, nextVisible: boolean) => {
      const previousPrefs = userColumnPrefs
      const nextPrefs: TasksKanbanPreferences = {
        ...previousPrefs,
        visibility: {
          ...(previousPrefs.visibility || {}),
          [col.value]: nextVisible,
        },
      }

      setUserColumnPrefs(nextPrefs)

      if (!userId) return

      try {
        await setPreference(KANBAN_PREFERENCES_KEY, nextPrefs)
      } catch (err: unknown) {
        setUserColumnPrefs(previousPrefs)
        toast.error(err instanceof Error ? err.message : 'Unable to save column preference')
      }
    },
    [setPreference, userColumnPrefs, userId]
  )

  const handleToggleColumn = useCallback(
    (statusValue: string) => {
      const target = allColumns.find((col) => col.value === statusValue)
      if (!target) return
      void persistColumnVisibility(target, !target.visible)
    },
    [allColumns, persistColumnVisibility]
  )

  const handleHideColumn = useCallback(
    (statusValue: string) => {
      const target = allColumns.find((col) => col.value === statusValue)
      if (!target || !target.visible) return
      void persistColumnVisibility(target, false)
    },
    [allColumns, persistColumnVisibility]
  )

  const persistColumnReorder = useCallback(
    async (nextOrdered: KanbanColumnConfig[]) => {
      const previousPrefs = userColumnPrefs
      const nextPrefs: TasksKanbanPreferences = {
        ...previousPrefs,
        order: nextOrdered.map((col) => col.value),
      }

      setUserColumnPrefs(nextPrefs)

      if (!userId) return

      try {
        await setPreference(KANBAN_PREFERENCES_KEY, nextPrefs)
      } catch (err: unknown) {
        setUserColumnPrefs(previousPrefs)
        toast.error(err instanceof Error ? err.message : 'Unable to save column order')
      }
    },
    [setPreference, userColumnPrefs, userId]
  )

  const handleDropColumnOnColumn = useCallback(
    (draggedValue: string, targetValue: string) => {
      if (draggedValue === targetValue) return

      const ordered = [...columnConfigs]
      const fromIndex = ordered.findIndex((c) => c.value === draggedValue)
      const toIndex = ordered.findIndex((c) => c.value === targetValue)
      if (fromIndex === -1 || toIndex === -1) return

      const [moved] = ordered.splice(fromIndex, 1)
      ordered.splice(toIndex, 0, moved)

      void persistColumnReorder(ordered)
    },
    [columnConfigs, persistColumnReorder]
  )

  const handleMoveColumnStep = useCallback(
    (statusValue: string, direction: -1 | 1) => {
      const ordered = [...columnConfigs]
      const index = ordered.findIndex((c) => c.value === statusValue)
      const targetIndex = index + direction
      if (index === -1 || targetIndex < 0 || targetIndex >= ordered.length) return

      const [moved] = ordered.splice(index, 1)
      ordered.splice(targetIndex, 0, moved)

      void persistColumnReorder(ordered)
    },
    [columnConfigs, persistColumnReorder]
  )

  const handleAddColumn = useCallback(
    async (rawLabel: string): Promise<{ error?: string; ok: boolean }> => {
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
          await persistColumnVisibility(existing, true)
          toast.success(`"${existing.label}" column shown`)
          return { ok: true }
        }
        return { ok: false, error: `"${existing.label}" column already exists` }
      }

      const nextOrder = allColumns.reduce((max, c) => Math.max(max, c.order), -1) + 1
      setIsAddingNewColumn(true)

      try {
        const res = await fetch(`${apiRoute}/task-statuses`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: label,
            slug: value,
            order: nextOrder,
            isVisible: true,
            color: '#64748B',
          }),
        })

        if (!res.ok) {
          let errMsg = 'Unable to create status column'
          try {
            const errBody = (await res.json()) as {
              errors?: Array<{ message?: string }>
              message?: string
            }
            errMsg = errBody?.errors?.[0]?.message || errBody?.message || errMsg
          } catch {
            // Keep fallback message
          }
          return { ok: false, error: errMsg }
        }

        const result = (await res.json()) as { doc?: TaskStatusDoc }
        if (result?.doc) {
          const createdCol = mapStatusDocsToColumns([result.doc])[0]
          setBaseColumns((prev) => [...prev, createdCol].sort((a, b) => a.order - b.order))
        } else {
          triggerRefresh()
        }

        toast.success(`Added "${label}" column`)
        return { ok: true }
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to create column',
        }
      } finally {
        setIsAddingNewColumn(false)
      }
    },
    [allColumns, apiRoute, persistColumnVisibility, triggerRefresh]
  )

  const handleRemoveCustomColumn = useCallback(
    async (col: KanbanColumnConfig) => {
      const count = tasksByStatus[col.value]?.length ?? 0
      if (count > 0) {
        toast.error('Move or delete tasks in this column before removing it')
        return
      }

      if (!col.id) {
        setBaseColumns((prev) => prev.filter((c) => c.value !== col.value))
        return
      }

      const previous = baseColumns
      setBaseColumns((prev) => prev.filter((c) => c.value !== col.value))

      try {
        const res = await fetch(`${apiRoute}/task-statuses/${col.id}`, {
          method: 'DELETE',
          credentials: 'include',
        })
        if (!res.ok) {
          let errMsg = 'Unable to delete column'
          try {
            const errBody = (await res.json()) as {
              errors?: Array<{ message?: string }>
              message?: string
            }
            errMsg = errBody?.errors?.[0]?.message || errBody?.message || errMsg
          } catch {
            // Keep default
          }
          throw new Error(errMsg)
        }
        toast.success(`Removed "${col.label}" column`)
      } catch (err: unknown) {
        setBaseColumns(previous)
        toast.error(err instanceof Error ? err.message : 'Unable to delete column')
      }
    },
    [apiRoute, baseColumns, tasksByStatus]
  )

  const handleResetColumns = useCallback(async () => {
    const previousPrefs = userColumnPrefs
    const nextVisibility: Record<string, boolean> = {}
    for (const col of baseColumns) {
      nextVisibility[col.value] = true
    }

    const nextPrefs: TasksKanbanPreferences = {
      ...previousPrefs,
      visibility: nextVisibility,
    }

    setUserColumnPrefs(nextPrefs)

    if (!userId) return

    try {
      await setPreference(KANBAN_PREFERENCES_KEY, nextPrefs)
      toast.success('All columns shown')
    } catch (err: unknown) {
      setUserColumnPrefs(previousPrefs)
      toast.error(err instanceof Error ? err.message : 'Unable to show all columns')
    }
  }, [baseColumns, setPreference, userColumnPrefs, userId])

  const persistTaskMove = useCallback(
    async (taskId: string | number, nextStatusSlug: string, nextOrder: number) => {
      const idKey = String(taskId)
      const previousSnapshot = tasks
      const currentTask = tasks.find((t) => String(t.id) === idKey)
      if (!currentTask) return
      const currentStatusSlug = resolveTaskStatusSlug(currentTask.status, allColumns)
      if (currentStatusSlug === nextStatusSlug && (currentTask.order ?? 0) === nextOrder) {
        return
      }

      const targetColumn = allColumns.find((col) => col.value === nextStatusSlug)
      const statusPayloadValue = targetColumn?.id ?? nextStatusSlug
      const optimisticStatus: TaskRecord['status'] = targetColumn?.id
        ? {
            id: targetColumn.id,
            name: targetColumn.label,
            slug: targetColumn.value,
            order: targetColumn.order,
            isVisible: targetColumn.visible,
            color: targetColumn.color,
            isSystem: targetColumn.isDefault,
          }
        : nextStatusSlug

      setSavingIds((prev) => new Set(prev).add(idKey))
      setTasks((prev) =>
        prev.map((t) =>
          String(t.id) === idKey ? { ...t, status: optimisticStatus, order: nextOrder } : t
        )
      )

      try {
        const res = await fetch(`${apiRoute}/tasks/${taskId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: statusPayloadValue,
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
    [allColumns, apiRoute, tasks]
  )

  const handleDropOnColumn = useCallback(
    (draggedId: string | number, targetStatus: string) => {
      const currentTask = tasks.find((t) => String(t.id) === String(draggedId))
      if (!currentTask) return
      const currentStatusSlug = resolveTaskStatusSlug(currentTask.status, allColumns)
      if (currentStatusSlug === targetStatus) return

      const columnTasks = tasksByStatus[targetStatus] || []
      const maxOrder = columnTasks.reduce((max, t) => Math.max(max, t.order ?? 0), 0)
      const nextOrder = columnTasks.length === 0 ? 0 : maxOrder + 1

      void persistTaskMove(draggedId, targetStatus, nextOrder)
    },
    [allColumns, persistTaskMove, tasks, tasksByStatus]
  )

  const handleDropOnCard = useCallback(
    (draggedId: string | number, targetTask: TaskRecord) => {
      if (String(draggedId) === String(targetTask.id)) return
      const targetOrder = targetTask.order ?? 0
      const targetStatusSlug = resolveTaskStatusSlug(targetTask.status, allColumns)
      void persistTaskMove(draggedId, targetStatusSlug, Math.max(0, targetOrder))
    },
    [allColumns, persistTaskMove]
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

      const targetColumn = allColumns.find((col) => col.value === status)
      const columnTasks = tasksByStatus[status] || []
      const maxOrder = columnTasks.reduce((max, t) => Math.max(max, t.order ?? 0), 0)
      const nextOrder = columnTasks.length === 0 ? 0 : maxOrder + 1

      const payload: Record<string, unknown> = {
        title: draft.title,
        slug: buildUniqueTaskSlug(draft.title, tasks),
        status: targetColumn?.id ?? status,
        type: 'task',
        priority: 'medium',
        order: nextOrder,
      }

      if (draft.description) {
        payload.description = draft.description
      }
      if (draft.assignee) {
        const numericAssignee = Number(draft.assignee)
        payload.assignee =
          !Number.isNaN(numericAssignee) && /^\d+$/.test(draft.assignee)
            ? numericAssignee
            : draft.assignee
      } else if (onlyMyTasks && userId) {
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
      allColumns,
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
                    <span className="task-kanban__columns-popover-title">
                      Columns & order
                    </span>
                    <button
                      className="task-kanban__columns-reset-btn"
                      onClick={() => void handleResetColumns()}
                      type="button"
                    >
                      Show all
                    </button>
                  </div>

                  <div className="task-kanban__columns-list">
                    {allColumns.map((col, idx) => {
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
                              style={{ backgroundColor: col.color }}
                            />
                            <span className="task-kanban__columns-item-name">{col.label}</span>
                            <span className="task-kanban__columns-item-count">{count}</span>
                          </label>

                          <div className="task-kanban__columns-order-btns">
                            <button
                              aria-label={`Move ${col.label} up`}
                              className="task-kanban__columns-step-btn"
                              disabled={idx === 0}
                              onClick={() => handleMoveColumnStep(col.value, -1)}
                              title="Move left"
                              type="button"
                            >
                              ↑
                            </button>
                            <button
                              aria-label={`Move ${col.label} down`}
                              className="task-kanban__columns-step-btn"
                              disabled={idx === allColumns.length - 1}
                              onClick={() => handleMoveColumnStep(col.value, 1)}
                              title="Move right"
                              type="button"
                            >
                              ↓
                            </button>
                          </div>

                          {!col.isDefault && canDeleteStatuses && (
                            <button
                              aria-label={`Delete ${col.label} column`}
                              className="task-kanban__columns-remove-btn"
                              disabled={count > 0}
                              onClick={() => void handleRemoveCustomColumn(col)}
                              title={
                                count > 0
                                  ? 'Move or delete tasks in this column before deleting'
                                  : 'Delete custom status'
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

                  {canCreateStatuses && (
                    <>
                      <form
                        className="task-kanban__columns-add-form"
                        onSubmit={(e) => {
                          e.preventDefault()
                          void handleAddColumn(popoverColumnName).then((res) => {
                            if (!res.ok) {
                              setPopoverColumnError(res.error || 'Could not add column')
                              return
                            }
                            setPopoverColumnName('')
                            setPopoverColumnError(null)
                          })
                        }}
                      >
                        <input
                          aria-label="Add new column name"
                          className="task-kanban-inline-form__input"
                          disabled={isAddingNewColumn}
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
                          disabled={isAddingNewColumn || !popoverColumnName.trim()}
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
                    </>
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
              onClick={() => void handleResetColumns()}
              type="button"
            >
              Show all columns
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
                  assignableUsers={assignableUsers}
                  canEdit={canUpdateTasks}
                  canReorderColumns={Boolean(userId)}
                  column={column}
                  creatingError={addingColumn === column.value ? creatingError : null}
                  defaultAssigneeId={onlyMyTasks && userId ? String(userId) : ''}
                  hasCreatePermission={hasCreatePermission}
                  isAdding={addingColumn === column.value}
                  isSubmittingCreate={isCreatingTask && addingColumn === column.value}
                  key={column.value}
                  onCancelCreate={handleCancelCreate}
                  onCreateTask={handleCreateTask}
                  onDropColumnOnColumn={handleDropColumnOnColumn}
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

            {canCreateStatuses && (
              <AddColumnRail isSubmitting={isAddingNewColumn} onAddColumn={handleAddColumn} />
            )}
          </div>
        )}
      </div>
    </DndProvider>
  )
}
