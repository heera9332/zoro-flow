'use client'

import '@bryntum/scheduler-community'
import '@bryntum/core-community/fontawesome/css/fontawesome.css'
import '@bryntum/core-community/fontawesome/css/solid.css'
import '@bryntum/calendar-community/calendar.css'
import '@bryntum/calendar-community/svalbard.css'

import type { EventModel } from '@bryntum/calendar-community'
import { BryntumCalendar } from '@bryntum/calendar-react-community'
import type { Model, Store } from '@bryntum/core-community'
import { Link, toast, useConfig, useListQuery } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_TASK_COLUMNS, type KanbanColumnConfig, type TaskStatusDoc } from '../constants'
import {
  mapTasksToTimelineData,
  type TimelineTaskRecord,
} from './timelineMapper'
import './TaskTimelineView.scss'

interface TaskTimelineViewProps {
  hasCreatePermission: boolean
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

export const TaskTimelineView: React.FC<TaskTimelineViewProps> = ({ hasCreatePermission }) => {
  const { config } = useConfig()
  const { query } = useListQuery()
  const router = useRouter()

  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = config?.routes?.admin || '/admin'

  const [tasks, setTasks] = useState<TimelineTaskRecord[]>([])
  const [columns, setColumns] = useState<KanbanColumnConfig[]>(DEFAULT_TASK_COLUMNS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [priorityFilter, setPriorityFilter] = useState<string>('all')

  const pendingSavesRef = useRef<Set<string>>(new Set())

  const queryWhere = query?.where

  const fetchTimelineData = useCallback(async () => {
    const params = new URLSearchParams({
      depth: '1',
      limit: '200',
      sort: 'startDate,dueDate',
    })

    if (queryWhere) {
      appendQueryParams(params, 'where', queryWhere)
    }

    const [tasksRes, statusesRes] = await Promise.all([
      fetch(formatAdminURL({ apiRoute, path: `/tasks?${params.toString()}` }), {
        credentials: 'include',
      }),
      fetch(formatAdminURL({ apiRoute, path: '/task-statuses?limit=100&sort=order' }), {
        credentials: 'include',
      }),
    ])

    if (!tasksRes.ok) {
      throw new Error('Failed to load tasks for timeline view.')
    }

    const tasksJson = (await tasksRes.json()) as { docs?: TimelineTaskRecord[] }
    const nextTasks = tasksJson.docs || []

    let nextColumns = DEFAULT_TASK_COLUMNS
    if (statusesRes.ok) {
      const statusesJson = (await statusesRes.json()) as { docs?: TaskStatusDoc[] }
      if (Array.isArray(statusesJson.docs) && statusesJson.docs.length > 0) {
        nextColumns = mapStatusDocsToColumns(statusesJson.docs)
      }
    }

    return { nextTasks, nextColumns }
  }, [apiRoute, queryWhere])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        const { nextTasks, nextColumns } = await fetchTimelineData()
        if (!cancelled) {
          setTasks(nextTasks)
          setColumns(nextColumns)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load timeline.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void run()

    return () => {
      cancelled = true
    }
  }, [fetchTimelineData])

  const filteredTasks = useMemo(() => {
    if (priorityFilter === 'all') return tasks
    return tasks.filter((t) => t.priority === priorityFilter)
  }, [priorityFilter, tasks])

  const { resources, events, unscheduledTasks } = useMemo(
    () => mapTasksToTimelineData(filteredTasks, columns),
    [columns, filteredTasks],
  )

  const initialDate = useMemo(() => {
    if (events.length > 0) {
      return new Date(events[0].startDate)
    }
    return new Date()
  }, [events])

  const persistTaskSchedule = useCallback(
    async (record: Model, changes: Record<string, unknown>) => {
      const taskId = record.id
      if (taskId === undefined || taskId === null) return

      const key = String(taskId)
      if (pendingSavesRef.current.has(key)) return
      pendingSavesRef.current.add(key)

      try {
        const eventRec = record as EventModel & {
          startDate?: Date
          endDate?: Date
          resourceId?: string | number
        }

        const body: Record<string, unknown> = {}
        if ('startDate' in changes && eventRec.startDate instanceof Date) {
          body.startDate = eventRec.startDate.toISOString()
        }
        if ('endDate' in changes && eventRec.endDate instanceof Date) {
          body.dueDate = eventRec.endDate.toISOString()
        }
        if ('resourceId' in changes) {
          const resId = String(eventRec.resourceId || '')
          body.assignee =
            resId && resId !== 'unassigned'
              ? Number.isNaN(Number(resId))
                ? resId
                : Number(resId)
              : null
        }

        if (Object.keys(body).length === 0) return

        const res = await fetch(formatAdminURL({ apiRoute, path: `/tasks/${taskId}` }), {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })

        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as {
            errors?: Array<{ message?: string }>
            message?: string
          }
          const msg =
            errJson.errors?.[0]?.message ||
            errJson.message ||
            'You do not have permission to reschedule this task.'
          toast.error(msg)
          const refreshed = await fetchTimelineData()
          setTasks(refreshed.nextTasks)
          return
        }

        toast.success('Task schedule updated.')
        const refreshed = await fetchTimelineData()
        setTasks(refreshed.nextTasks)
      } catch {
        toast.error('Network error while updating task schedule.')
      } finally {
        pendingSavesRef.current.delete(key)
      }
    },
    [apiRoute, fetchTimelineData],
  )

  const handleDataChange = useCallback(
    ({
      action,
      record,
      changes,
      store,
    }: {
      store: Store
      action: 'remove' | 'removeAll' | 'add' | 'clearchanges' | 'filter' | 'update' | 'dataset' | 'replace'
      record: Model
      changes: object
    }) => {
      if (action !== 'update' || !record) return
      const storeName = (store as Store & { id?: string })?.id
      if (storeName && storeName !== 'events') return
      const changeMap = changes as Record<string, unknown>
      if ('startDate' in changeMap || 'endDate' in changeMap || 'resourceId' in changeMap) {
        void persistTaskSchedule(record, changeMap)
      }
    },
    [persistTaskSchedule],
  )

  const handleBeforeEventEdit = useCallback(
    ({ eventRecord }: { eventRecord: EventModel }) => {
      if (eventRecord?.id !== undefined && eventRecord?.id !== null) {
        router.push(
          formatAdminURL({
            adminRoute,
            path: `/collections/tasks/${eventRecord.id}`,
          }),
        )
      }
      return false
    },
    [adminRoute, router],
  )

  if (loading) {
    return (
      <div className="task-timeline-view__state">
        <span>Loading timeline...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="task-timeline-view__state task-timeline-view__state--error" role="alert">
        <span>{error}</span>
      </div>
    )
  }

  return (
    <div className="task-timeline-view">
      <div className="task-timeline-view__bar">
        <div className="task-timeline-view__meta">
          <span>
            Showing <strong>{events.length}</strong> scheduled task{events.length === 1 ? '' : 's'}
          </span>
          {unscheduledTasks.length > 0 && (
            <span className="task-timeline-view__unscheduled-count">
              · {unscheduledTasks.length} without start/due date
            </span>
          )}
        </div>

        <div className="task-timeline-view__controls">
          <label className="task-timeline-view__filter">
            <span>Priority</span>
            <select
              onChange={(e) => setPriorityFilter(e.target.value)}
              value={priorityFilter}
            >
              <option value="all">All</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>

          {hasCreatePermission && (
            <Link
              className="task-timeline-view__create-link"
              href={formatAdminURL({ adminRoute, path: '/collections/tasks/create' })}
              prefetch={false}
            >
              + New Task
            </Link>
          )}
        </div>
      </div>

      <div className="task-timeline-view__calendar-shell">
        <BryntumCalendar
          autoCreate={false}
          date={initialDate}
          eventMenuFeature={false}
          events={events}
          height={640}
          mode="timeline"
          modes={{
            timeline: {
              type: 'scheduler',
              title: 'Timeline',
              tier: 'community',
              barMargin: 6,
              rowHeight: 46,
              eventStyle: 'colored',
              columns: [
                {
                  text: 'Assignee',
                  field: 'name',
                  width: 170,
                },
              ],
            },
            day: true,
            week: true,
            month: true,
            agenda: true,
          }}
          onBeforeEventEdit={handleBeforeEventEdit}
          onDataChange={handleDataChange}
          resources={resources}
          scheduleMenuFeature={false}
        />
      </div>

      {unscheduledTasks.length > 0 && (
        <div className="task-timeline-view__unscheduled">
          <div className="task-timeline-view__unscheduled-title">
            Unscheduled Tasks (add a Start Date or Due Date to place on the timeline)
          </div>
          <div className="task-timeline-view__unscheduled-list">
            {unscheduledTasks.slice(0, 12).map((task) => (
              <Link
                className="task-timeline-view__unscheduled-pill"
                href={formatAdminURL({ adminRoute, path: `/collections/tasks/${task.id}` })}
                key={String(task.id)}
                prefetch={false}
              >
                <span>{task.title}</span>
                <span className="task-timeline-view__unscheduled-priority">{task.priority}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default TaskTimelineView
