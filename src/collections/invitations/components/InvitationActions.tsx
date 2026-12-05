'use client'

import { useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useState } from 'react'
import './InvitationActions.scss'

export const InvitationActions: React.FC = () => {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const statusField = useFormFields(([fields]) => fields?.status)
  const status = typeof statusField?.value === 'string' ? statusField.value : 'pending'

  const apiRoute = config?.routes?.api || '/api'

  const [busy, setBusy] = useState<'resend' | 'revoke' | null>(null)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  if (!id) {
    return null
  }

  const handleResend = async () => {
    setBusy('resend')
    setFeedback(null)
    setCopied(false)

    try {
      const url = formatAdminURL({
        apiRoute,
        path: `/invitations/${id}/resend`,
      })
      const res = await fetch(url, { method: 'POST', credentials: 'include' })
      const data = (await res.json().catch(() => ({}))) as {
        inviteUrl?: string
        emailDeliveryStatus?: string
        error?: string
      }

      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to resend invitation.' })
        return
      }

      if (data.inviteUrl) {
        setInviteUrl(data.inviteUrl)
      }

      const deliveryNote =
        data.emailDeliveryStatus === 'sent'
          ? 'A fresh invitation email was sent.'
          : 'Invitation link rotated (email delivery is not configured or unavailable — copy the link below).'

      setFeedback({ type: 'success', text: deliveryNote })
    } catch {
      setFeedback({ type: 'error', text: 'Network error while resending invitation.' })
    } finally {
      setBusy(null)
    }
  }

  const handleRevoke = async () => {
    setBusy('revoke')
    setFeedback(null)

    try {
      const url = formatAdminURL({
        apiRoute,
        path: `/invitations/${id}/revoke`,
      })
      const res = await fetch(url, { method: 'POST', credentials: 'include' })
      const data = (await res.json().catch(() => ({}))) as { error?: string }

      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to revoke invitation.' })
        return
      }

      setInviteUrl(null)
      setFeedback({ type: 'success', text: 'Invitation revoked. Refreshing status...' })
      window.location.reload()
    } catch {
      setFeedback({ type: 'error', text: 'Network error while revoking invitation.' })
    } finally {
      setBusy(null)
    }
  }

  const handleCopy = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy to clipboard.' })
    }
  }

  const canModify = status === 'pending' || status === 'expired'

  return (
    <div className="invitation-actions">
      <div className="invitation-actions__header">Invitation Actions</div>

      {!canModify && (
        <p className="invitation-actions__muted">
          This invitation is <strong>{status}</strong> and cannot be resent or revoked.
        </p>
      )}

      {canModify && (
        <div className="invitation-actions__buttons">
          <button
            className="invitation-actions__btn invitation-actions__btn--primary"
            disabled={busy !== null}
            onClick={() => void handleResend()}
            type="button"
          >
            {busy === 'resend' ? 'Rotating link...' : 'Resend & Get Link'}
          </button>

          {status === 'pending' && (
            <button
              className="invitation-actions__btn invitation-actions__btn--danger"
              disabled={busy !== null}
              onClick={() => void handleRevoke()}
              type="button"
            >
              {busy === 'revoke' ? 'Revoking...' : 'Revoke Invitation'}
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`invitation-actions__feedback invitation-actions__feedback--${feedback.type}`}
          role="status"
        >
          {feedback.text}
        </div>
      )}

      {inviteUrl && (
        <div className="invitation-actions__link-box">
          <input
            aria-label="Invitation URL"
            className="invitation-actions__link-input"
            readOnly
            type="text"
            value={inviteUrl}
          />
          <button
            className="invitation-actions__btn"
            onClick={() => void handleCopy()}
            type="button"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
    </div>
  )
}
