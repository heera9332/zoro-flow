'use client'

import { Link, useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useEffect, useState } from 'react'
import './TaskRecurrenceField.scss'

type FreqOption = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
type Weekday = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU'

const WEEKDAYS: Array<{ code: Weekday; label: string }> = [
  { code: 'MO', label: 'Mon' },
  { code: 'TU', label: 'Tue' },
  { code: 'WE', label: 'Wed' },
  { code: 'TH', label: 'Thu' },
  { code: 'FR', label: 'Fri' },
  { code: 'SA', label: 'Sat' },
  { code: 'SU', label: 'Sun' },
]

interface SeriesSummary {
  id: number | string
  title: string
  repeatType: 'scheduled' | 'after-completion'
  recurrenceRule?: string | null
  timezone?: string | null
  isActive?: boolean | null
  generatedCount?: number | null
  nextOccurrenceDate?: string | null
  startDateShiftDays?: number | null
  dueDateShiftDays?: number | null
}

function getId(value: unknown): string | number | undefined {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id: string | number }).id
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }
  return undefined
}

export const TaskRecurrenceField: React.FC = () => {
  const { id: taskId } = useDocumentInfo()
  const { config } = useConfig()

  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = config?.routes?.admin || '/admin'

  const parentTaskField = useFormFields(([fields]) => fields?.parentTask)
  const taskSeriesField = useFormFields(([fields]) => fields?.['recurrence.taskSeries'])
  const sequenceField = useFormFields(([fields]) => fields?.['recurrence.sequence'])

  const isSubtask = Boolean(getId(parentTaskField?.value))
  const seriesId = getId(taskSeriesField?.value)
  const sequence = typeof sequenceField?.value === 'number' ? sequenceField.value : null

  const [series, setSeries] = useState<SeriesSummary | null>(null)
  const [loadingSeries, setLoadingSeries] = useState(Boolean(seriesId))

  // Editor state for making an ordinary task recurring
  const [editorOpen, setEditorOpen] = useState(false)
  const [repeatType, setRepeatType] = useState<'scheduled' | 'after-completion'>('scheduled')
  const [freq, setFreq] = useState<FreqOption>('WEEKLY')
  const [interval, setIntervalValue] = useState(1)
  const [byDay, setByDay] = useState<Weekday[]>(['MO'])
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [endType, setEndType] = useState<'never' | 'date' | 'count'>('never')
  const [endDate, setEndDate] = useState('')
  const [occurrenceLimit, setOccurrenceLimit] = useState(10)
  const [startShiftDays, setStartShiftDays] = useState(30)
  const [dueShiftDays, setDueShiftDays] = useState(30)

  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [createdTaskId, setCreatedTaskId] = useState<string | number | null>(null)

  useEffect(() => {
    if (!seriesId) {
      return
    }

    let cancelled = false
    const loadSeries = async () => {
      try {
        const res = await fetch(
          formatAdminURL({ apiRoute, path: `/task-series/${seriesId}?depth=0` }),
          { credentials: 'include' },
        )
        if (!res.ok || cancelled) return
        const data = (await res.json()) as SeriesSummary
        if (!cancelled) {
          setSeries(data)
        }
      } catch {
        // Ignore non-fatal read error
      } finally {
        if (!cancelled) {
          setLoadingSeries(false)
        }
      }
    }

    void loadSeries()

    return () => {
      cancelled = true
    }
  }, [apiRoute, seriesId])

  if (!taskId) {
    return (
      <div className="task-recurrence-field">
        <div className="task-recurrence-field__muted">
          Save this task first to configure recurrence.
        </div>
      </div>
    )
  }

  if (isSubtask && !seriesId) {
    return null
  }

  const toggleWeekday = (code: Weekday) => {
    setByDay((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code],
    )
  }

  const buildRuleString = (): string => {
    const parts: string[] = [`FREQ=${freq}`]
    if (interval > 1) parts.push(`INTERVAL=${interval}`)
    if (freq === 'WEEKLY' && byDay.length > 0) {
      parts.push(`BYDAY=${byDay.join(',')}`)
    }
    return parts.join(';')
  }

  const handleCreateSeries = async () => {
    setBusy(true)
    setFeedback(null)

    try {
      const payloadBody = {
        sourceTaskId: taskId,
        repeatType,
        recurrenceRule: repeatType === 'scheduled' ? buildRuleString() : undefined,
        timezone,
        endType,
        endDate: endType === 'date' && endDate ? new Date(endDate).toISOString() : undefined,
        occurrenceLimit: endType === 'count' ? occurrenceLimit : undefined,
        startDateShiftDays: repeatType === 'after-completion' ? startShiftDays : undefined,
        dueDateShiftDays: repeatType === 'after-completion' ? dueShiftDays : undefined,
      }

      const res = await fetch(formatAdminURL({ apiRoute, path: '/task-series/from-task' }), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBody),
      })

      const data = (await res.json().catch(() => ({}))) as {
        series?: SeriesSummary
        error?: string
      }

      if (!res.ok || !data.series) {
        setFeedback({ type: 'error', text: data.error || 'Could not create recurring series.' })
        return
      }

      setSeries(data.series)
      setEditorOpen(false)
      setFeedback({ type: 'success', text: 'Task converted to a recurring series.' })
      window.location.reload()
    } catch {
      setFeedback({ type: 'error', text: 'Network error while configuring recurrence.' })
    } finally {
      setBusy(false)
    }
  }

  const handleGenerateNext = async () => {
    if (!seriesId) return
    setBusy(true)
    setFeedback(null)
    setCreatedTaskId(null)

    try {
      const res = await fetch(
        formatAdminURL({ apiRoute, path: `/task-series/${seriesId}/generate` }),
        { method: 'POST', credentials: 'include' },
      )
      const data = (await res.json().catch(() => ({}))) as {
        created?: boolean
        task?: { id: number | string }
        reason?: string
        error?: string
      }

      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to generate next occurrence.' })
        return
      }

      if (data.created && data.task?.id) {
        setCreatedTaskId(data.task.id)
        setFeedback({ type: 'success', text: `Generated occurrence #${data.task.id}.` })
      } else {
        setFeedback({
          type: 'error',
          text: `No occurrence generated (${data.reason || 'already exists or limit reached'}).`,
        })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while generating occurrence.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="task-recurrence-field">
      <div className="task-recurrence-field__header">
        <span>Recurrence</span>
        {seriesId && series && (
          <span
            className={`task-recurrence-field__badge ${
              series.isActive ? 'task-recurrence-field__badge--active' : ''
            }`}
          >
            {series.isActive ? 'Active' : 'Paused'}
          </span>
        )}
      </div>

      {seriesId ? (
        <div className="task-recurrence-field__summary">
          {loadingSeries ? (
            <div className="task-recurrence-field__muted">Loading series details...</div>
          ) : series ? (
            <>
              <div className="task-recurrence-field__row">
                <strong>Type:</strong>{' '}
                {series.repeatType === 'scheduled' ? 'Scheduled' : 'After Completion'}
              </div>
              {series.repeatType === 'scheduled' && series.recurrenceRule && (
                <div className="task-recurrence-field__row">
                  <strong>Rule:</strong> <code>{series.recurrenceRule}</code>
                </div>
              )}
              {series.repeatType === 'after-completion' && (
                <div className="task-recurrence-field__row">
                  <strong>Shift:</strong> +{series.startDateShiftDays ?? 30}d start / +
                  {series.dueDateShiftDays ?? 30}d due
                </div>
              )}
              {sequence !== null && (
                <div className="task-recurrence-field__row">
                  <strong>Occurrence:</strong> #{sequence}
                </div>
              )}
              {series.nextOccurrenceDate && (
                <div className="task-recurrence-field__row">
                  <strong>Next due:</strong>{' '}
                  {new Date(series.nextOccurrenceDate).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </div>
              )}
            </>
          ) : null}

          <div className="task-recurrence-field__actions">
            <button
              className="task-recurrence-field__btn"
              disabled={busy}
              onClick={() => void handleGenerateNext()}
              type="button"
            >
              {busy ? 'Generating...' : 'Generate Next'}
            </button>
            <Link
              className="task-recurrence-field__link"
              href={formatAdminURL({
                adminRoute,
                path: `/collections/task-series/${seriesId}`,
              })}
              prefetch={false}
            >
              Open Series
            </Link>
          </div>
        </div>
      ) : (
        <>
          {!editorOpen ? (
            <button
              className="task-recurrence-field__btn task-recurrence-field__btn--full"
              onClick={() => setEditorOpen(true)}
              type="button"
            >
              Make Task Recurring
            </button>
          ) : (
            <div className="task-recurrence-field__editor">
              <label className="task-recurrence-field__control">
                <span>Repeat Mode</span>
                <select
                  onChange={(e) =>
                    setRepeatType(e.target.value as 'scheduled' | 'after-completion')
                  }
                  value={repeatType}
                >
                  <option value="scheduled">Scheduled (Calendar RRULE)</option>
                  <option value="after-completion">After Completion</option>
                </select>
              </label>

              {repeatType === 'scheduled' ? (
                <>
                  <div className="task-recurrence-field__grid">
                    <label className="task-recurrence-field__control">
                      <span>Frequency</span>
                      <select
                        onChange={(e) => setFreq(e.target.value as FreqOption)}
                        value={freq}
                      >
                        <option value="DAILY">Daily</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="MONTHLY">Monthly</option>
                        <option value="YEARLY">Yearly</option>
                      </select>
                    </label>
                    <label className="task-recurrence-field__control">
                      <span>Every</span>
                      <input
                        min={1}
                        onChange={(e) => setIntervalValue(Math.max(1, Number(e.target.value) || 1))}
                        type="number"
                        value={interval}
                      />
                    </label>
                  </div>

                  {freq === 'WEEKLY' && (
                    <div className="task-recurrence-field__control">
                      <span>Repeat On</span>
                      <div className="task-recurrence-field__days">
                        {WEEKDAYS.map((day) => (
                          <button
                            className={`task-recurrence-field__day ${
                              byDay.includes(day.code) ? 'task-recurrence-field__day--active' : ''
                            }`}
                            key={day.code}
                            onClick={() => toggleWeekday(day.code)}
                            type="button"
                          >
                            {day.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="task-recurrence-field__muted">
                    RRULE: <code>{buildRuleString()}</code>
                  </div>
                </>
              ) : (
                <div className="task-recurrence-field__grid">
                  <label className="task-recurrence-field__control">
                    <span>Start Shift (days)</span>
                    <input
                      min={0}
                      onChange={(e) => setStartShiftDays(Math.max(0, Number(e.target.value) || 0))}
                      type="number"
                      value={startShiftDays}
                    />
                  </label>
                  <label className="task-recurrence-field__control">
                    <span>Due Shift (days)</span>
                    <input
                      min={0}
                      onChange={(e) => setDueShiftDays(Math.max(0, Number(e.target.value) || 0))}
                      type="number"
                      value={dueShiftDays}
                    />
                  </label>
                </div>
              )}

              <label className="task-recurrence-field__control">
                <span>Timezone</span>
                <input
                  onChange={(e) => setTimezone(e.target.value)}
                  type="text"
                  value={timezone}
                />
              </label>

              <label className="task-recurrence-field__control">
                <span>Ends</span>
                <select
                  onChange={(e) => setEndType(e.target.value as 'never' | 'date' | 'count')}
                  value={endType}
                >
                  <option value="never">Never</option>
                  <option value="date">On Date</option>
                  <option value="count">After Occurrences</option>
                </select>
              </label>

              {endType === 'date' && (
                <label className="task-recurrence-field__control">
                  <span>End Date &amp; Time</span>
                  <input
                    onChange={(e) => setEndDate(e.target.value)}
                    type="datetime-local"
                    value={endDate}
                  />
                </label>
              )}

              {endType === 'count' && (
                <label className="task-recurrence-field__control">
                  <span>Max Occurrences</span>
                  <input
                    min={1}
                    onChange={(e) => setOccurrenceLimit(Math.max(1, Number(e.target.value) || 1))}
                    type="number"
                    value={occurrenceLimit}
                  />
                </label>
              )}

              <div className="task-recurrence-field__actions">
                <button
                  className="task-recurrence-field__btn task-recurrence-field__btn--primary"
                  disabled={busy}
                  onClick={() => void handleCreateSeries()}
                  type="button"
                >
                  {busy ? 'Saving...' : 'Save Recurrence'}
                </button>
                <button
                  className="task-recurrence-field__btn"
                  disabled={busy}
                  onClick={() => setEditorOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {feedback && (
        <div
          className={`task-recurrence-field__feedback task-recurrence-field__feedback--${feedback.type}`}
          role="status"
        >
          <span>{feedback.text}</span>
          {createdTaskId && (
            <Link
              href={formatAdminURL({
                adminRoute,
                path: `/collections/tasks/${createdTaskId}`,
              })}
              prefetch={false}
            >
              View Task
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
