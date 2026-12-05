'use client'

import { Link, useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useState } from 'react'
import './TaskSeriesActions.scss'

export const TaskSeriesActions: React.FC = () => {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const isActiveField = useFormFields(([fields]) => fields?.isActive)
  const isActive = Boolean(isActiveField?.value)

  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = config?.routes?.admin || '/admin'

  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [createdTaskId, setCreatedTaskId] = useState<string | number | null>(null)

  if (!id) {
    return null
  }

  const handleGenerate = async () => {
    setBusy(true)
    setFeedback(null)
    setCreatedTaskId(null)

    try {
      const res = await fetch(formatAdminURL({ apiRoute, path: `/task-series/${id}/generate` }), {
        method: 'POST',
        credentials: 'include',
      })
      const data = (await res.json().catch(() => ({}))) as {
        created?: boolean
        task?: { id: number | string }
        reason?: string
        error?: string
      }

      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to generate occurrence.' })
        return
      }

      if (data.created && data.task?.id) {
        setCreatedTaskId(data.task.id)
        setFeedback({ type: 'success', text: `Generated Task #${data.task.id}.` })
      } else {
        setFeedback({
          type: 'error',
          text: `No task created (${data.reason || 'already generated or limit reached'}).`,
        })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while generating occurrence.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="task-series-actions">
      <div className="task-series-actions__header">Series Controls</div>
      <button
        className="task-series-actions__btn"
        disabled={busy || !isActive}
        onClick={() => void handleGenerate()}
        type="button"
      >
        {busy ? 'Generating...' : 'Generate Next Occurrence'}
      </button>

      {!isActive && (
        <div className="task-series-actions__muted">
          Series is paused. Enable &ldquo;Is Active&rdquo; and save to resume generation.
        </div>
      )}

      {feedback && (
        <div
          className={`task-series-actions__feedback task-series-actions__feedback--${feedback.type}`}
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
              Open Generated Task
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
