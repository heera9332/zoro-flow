'use client'

import { useAuth, useConfig, useDocumentInfo } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useEffect, useState } from 'react'
import './GoogleAccountSettings.scss'

interface ConnectionState {
  configured: boolean
  connected: boolean
  email: string | null
  connectedAt: string | null
  isSelf: boolean
  canDisconnect: boolean
}

const GOOGLE_MESSAGES: Record<string, { type: 'error' | 'success'; text: string }> = {
  connected: {
    type: 'success',
    text: 'Your Google account has been connected. You can now sign in with Google or email and password.',
  },
  already_linked: {
    type: 'error',
    text: 'That Google account is already connected to a different user.',
  },
  google_email_unverified: {
    type: 'error',
    text: 'Your Google account email address must be verified before it can be connected.',
  },
  oauth_denied: {
    type: 'error',
    text: 'Google authorization was cancelled.',
  },
  invalid_state: {
    type: 'error',
    text: 'Your Google connection session expired or was invalid. Please try again.',
  },
  not_configured: {
    type: 'error',
    text: 'Google OAuth is not configured on the server.',
  },
  account_inactive: {
    type: 'error',
    text: 'Your user account is inactive and cannot connect a Google account.',
  },
  oauth_failed: {
    type: 'error',
    text: 'Unable to complete Google account connection. Please try again.',
  },
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  )
}

function formatConnectedDate(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const GoogleAccountSettings: React.FC = () => {
  const { user } = useAuth()
  const { config } = useConfig()
  const { id: docId } = useDocumentInfo()

  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = config?.routes?.admin || '/admin'

  const targetUserId = docId ?? user?.id
  const isOwnAccount = Boolean(user?.id && targetUserId && String(user.id) === String(targetUserId))

  const [state, setState] = useState<ConnectionState | null>(null)
  const [loading, setLoading] = useState(Boolean(targetUserId))
  const [submitting, setSubmitting] = useState(false)
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  const connectionEndpoint = formatAdminURL({
    apiRoute,
    path: '/users/google-connection',
  })

  useEffect(() => {
    if (!targetUserId) {
      return
    }

    let cancelled = false

    const loadStatus = async () => {
      try {
        const url = isOwnAccount
          ? connectionEndpoint
          : `${connectionEndpoint}?userId=${encodeURIComponent(String(targetUserId))}`

        const res = await fetch(url, { credentials: 'include' })
        if (cancelled) return

        if (!res.ok) {
          setBanner({ type: 'error', text: 'Failed to load Google account connection status.' })
          setState(null)
          return
        }

        const data = (await res.json()) as ConnectionState
        if (!cancelled) {
          setState(data)
        }
      } catch {
        if (!cancelled) {
          setBanner({ type: 'error', text: 'Unable to reach server while checking Google status.' })
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadStatus()

    return () => {
      cancelled = true
    }
  }, [connectionEndpoint, isOwnAccount, targetUserId])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const statusParam = params.get('googleStatus')
    const errorParam = params.get('googleError')

    if (!statusParam && !errorParam) return

    const nextBanner =
      statusParam && GOOGLE_MESSAGES[statusParam]
        ? GOOGLE_MESSAGES[statusParam]
        : errorParam
          ? GOOGLE_MESSAGES[errorParam] || {
              type: 'error' as const,
              text: 'Could not connect Google account. Please try again.',
            }
          : null

    params.delete('googleStatus')
    params.delete('googleError')
    const nextSearch = params.toString()
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
    window.history.replaceState({}, '', cleanUrl)

    if (nextBanner) {
      void Promise.resolve().then(() => {
        setBanner(nextBanner)
      })
    }
  }, [])

  const handleConnect = () => {
    const returnPath = formatAdminURL({
      adminRoute,
      path: '/account',
    })
    const authorizeUrl = formatAdminURL({
      apiRoute,
      path: `/users/oauth/google/authorize?mode=connect&redirect=${encodeURIComponent(returnPath)}`,
    })
    window.location.assign(authorizeUrl)
  }

  const handleDisconnect = async () => {
    if (!targetUserId) return
    setSubmitting(true)
    setBanner(null)

    try {
      const disconnectUrl = formatAdminURL({
        apiRoute,
        path: isOwnAccount
          ? '/users/oauth/google/disconnect'
          : `/users/oauth/google/disconnect?userId=${encodeURIComponent(String(targetUserId))}`,
      })

      const res = await fetch(disconnectUrl, {
        method: 'DELETE',
        credentials: 'include',
      })

      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setBanner({
          type: 'error',
          text: data.error || 'Failed to disconnect Google account.',
        })
        return
      }

      setState((prev) =>
        prev
          ? {
              ...prev,
              connected: false,
              email: null,
              connectedAt: null,
            }
          : prev,
      )
      setBanner({
        type: 'success',
        text: 'Google account disconnected. You can still sign in with your email and password.',
      })
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error while disconnecting Google account.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (!targetUserId) {
    return (
      <div className="google-account-settings">
        <div className="google-account-settings__card">
          <p className="google-account-settings__muted">
            Save the user account first before managing connected authentication providers.
          </p>
        </div>
      </div>
    )
  }

  const formattedDate = formatConnectedDate(state?.connectedAt ?? null)

  return (
    <div className="google-account-settings">
      {banner && (
        <div
          className={`google-account-settings__banner google-account-settings__banner--${banner.type}`}
          role="status"
        >
          <span>{banner.text}</span>
        </div>
      )}

      <div className="google-account-settings__card">
        <div className="google-account-settings__row">
          <div className="google-account-settings__provider">
            <div className="google-account-settings__icon">
              <GoogleIcon />
            </div>
            <div>
              <div className="google-account-settings__title-row">
                <h4 className="google-account-settings__title">Google Account</h4>
                {!loading && state && (
                  <span
                    className={`google-account-settings__badge ${
                      state.connected
                        ? 'google-account-settings__badge--connected'
                        : 'google-account-settings__badge--disconnected'
                    }`}
                  >
                    {state.connected ? 'Connected' : 'Not connected'}
                  </span>
                )}
              </div>
              {loading ? (
                <p className="google-account-settings__muted">Checking connection status...</p>
              ) : state?.connected ? (
                <p className="google-account-settings__description">
                  Linked to <strong>{state.email}</strong>
                  {formattedDate ? ` · Connected ${formattedDate}` : ''}
                </p>
              ) : (
                <p className="google-account-settings__description">
                  Connect your Google account to sign in with Google in addition to your email and
                  password.
                </p>
              )}
            </div>
          </div>

          {!loading && state && (
            <div className="google-account-settings__actions">
              {isOwnAccount && !state.configured && (
                <span className="google-account-settings__muted">
                  Google OAuth is not configured
                </span>
              )}

              {isOwnAccount && state.configured && !state.connected && (
                <button
                  className="google-account-settings__btn google-account-settings__btn--primary"
                  disabled={submitting}
                  onClick={handleConnect}
                  type="button"
                >
                  <GoogleIcon />
                  <span>Connect Google Account</span>
                </button>
              )}

              {isOwnAccount && state.configured && state.connected && (
                <button
                  className="google-account-settings__btn google-account-settings__btn--secondary"
                  disabled={submitting}
                  onClick={handleConnect}
                  type="button"
                >
                  Change Google Account
                </button>
              )}

              {state.connected && state.canDisconnect && (
                <button
                  className="google-account-settings__btn google-account-settings__btn--danger"
                  disabled={submitting}
                  onClick={() => void handleDisconnect()}
                  type="button"
                >
                  {submitting ? 'Disconnecting...' : 'Disconnect'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="google-account-settings__footer">
          <span>
            Supported sign-in methods: <strong>Google Account</strong> and{' '}
            <strong>Email &amp; Password</strong>.
          </span>
        </div>
      </div>
    </div>
  )
}
