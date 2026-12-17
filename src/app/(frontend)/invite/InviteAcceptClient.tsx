'use client'

import Image from 'next/image'
import React, { useEffect, useState } from 'react'

interface VerifiedInvitation {
  id: number | string
  email: string
  displayName: string | null
  roles: string[]
  teams: string[]
  projects: string[]
  message: string | null
  inviterName: string | null
  expiresAt: string
  existingUser: boolean
  matchesAuthenticatedUser: boolean
}

interface InviteAcceptClientProps {
  token: string
  apiRoute: string
  adminRoute: string
  googleConfigured: boolean
  googleError: string | null
  currentUserEmail: string | null
}

const GOOGLE_INVITE_ERRORS: Record<string, string> = {
  oauth_denied: 'Google authorization was cancelled.',
  invalid_state: 'Your Google sign-in session expired. Please try again.',
  google_email_unverified: 'Your Google account email address must be verified.',
  google_account_mismatch: 'This user account is linked to a different Google account.',
  google_email_mismatch: 'Your Google email does not match the invited account email.',
  already_linked: 'That Google account is already connected to a different user.',
  expired: 'This invitation has expired.',
  revoked: 'This invitation has been revoked.',
  already_accepted: 'This invitation has already been accepted.',
  oauth_failed: 'Unable to complete Google sign-in. Please try again.',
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

export const InviteAcceptClient: React.FC<InviteAcceptClientProps> = ({
  token,
  apiRoute,
  adminRoute,
  googleConfigured,
  googleError,
  currentUserEmail,
}) => {
  const [loading, setLoading] = useState(Boolean(token))
  const [invitation, setInvitation] = useState<VerifiedInvitation | null>(null)
  const [loadError, setLoadError] = useState<string | null>(
    token ? null : 'Missing invitation token.',
  )

  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(
    googleError ? GOOGLE_INVITE_ERRORS[googleError] || GOOGLE_INVITE_ERRORS.oauth_failed : null,
  )

  useEffect(() => {
    if (!token) return

    let cancelled = false
    const verify = async () => {
      try {
        const res = await fetch(
          `${apiRoute}/invitations/verify?token=${encodeURIComponent(token)}`,
          { credentials: 'include' },
        )
        const data = (await res.json().catch(() => ({}))) as {
          valid?: boolean
          invitation?: VerifiedInvitation
          error?: string
        }

        if (cancelled) return

        if (!res.ok || !data.valid || !data.invitation) {
          setLoadError(data.error || 'This invitation link is invalid or expired.')
          return
        }

        setInvitation(data.invitation)
        if (data.invitation.displayName) {
          setDisplayName(data.invitation.displayName)
        }
      } catch {
        if (!cancelled) {
          setLoadError('Unable to verify invitation right now. Please try again.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void verify()

    return () => {
      cancelled = true
    }
  }, [apiRoute, token])

  const handleAcceptWithPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invitation) return
    setSubmitError(null)

    if (!invitation.existingUser && password.length < 8) {
      setSubmitError('Password must be at least 8 characters long.')
      return
    }
    if (!invitation.existingUser && password !== confirmPassword) {
      setSubmitError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${apiRoute}/invitations/accept`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          mode: 'password',
          displayName: displayName.trim() || undefined,
          password,
        }),
      })

      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        redirectTo?: string
      }

      if (!res.ok) {
        setSubmitError(data.error || 'Unable to accept invitation.')
        return
      }

      window.location.assign(data.redirectTo || adminRoute)
    } catch {
      setSubmitError('Network error while accepting invitation.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAcceptSession = async () => {
    setSubmitError(null)
    setSubmitting(true)

    try {
      const res = await fetch(`${apiRoute}/invitations/accept`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          mode: 'session',
        }),
      })

      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        redirectTo?: string
      }

      if (!res.ok) {
        setSubmitError(data.error || 'Unable to accept invitation.')
        return
      }

      window.location.assign(data.redirectTo || adminRoute)
    } catch {
      setSubmitError('Network error while accepting invitation.')
    } finally {
      setSubmitting(false)
    }
  }

  const googleInviteUrl = `${apiRoute}/users/oauth/google/authorize?mode=invite&inviteToken=${encodeURIComponent(token)}&redirect=${encodeURIComponent(adminRoute)}`

  return (
    <div className="invite-page">
      <div className="invite-card">
        <div className="invite-card__brand">
          <Image
            alt="Zoro Flow"
            className="invite-card__brand-logo"
            height={28}
            src="/assets/images/zoro.png"
            unoptimized
            width={28}
          />
          <span>Zoro Flow</span>
        </div>

        {loading && <p className="invite-card__muted">Verifying your invitation...</p>}

        {!loading && loadError && (
          <div className="invite-card__error-box">
            <h1>Invitation Unavailable</h1>
            <p>{loadError}</p>
            <a className="invite-card__link-btn" href={`${adminRoute}/login`}>
              Go to Sign In
            </a>
          </div>
        )}

        {!loading && invitation && (
          <>
            <h1 className="invite-card__heading">You&apos;re invited to Zoro Flow</h1>
            <p className="invite-card__subtitle">
              {invitation.inviterName ? `${invitation.inviterName} invited ` : 'Invitation for '}
              <strong>{invitation.email}</strong>
            </p>

            <div className="invite-card__details">
              <div>
                <span className="invite-card__label">Role(s)</span>
                <span className="invite-card__value">{invitation.roles.join(', ')}</span>
              </div>
              {invitation.teams.length > 0 && (
                <div>
                  <span className="invite-card__label">Team(s)</span>
                  <span className="invite-card__value">{invitation.teams.join(', ')}</span>
                </div>
              )}
              {invitation.projects.length > 0 && (
                <div>
                  <span className="invite-card__label">Project(s)</span>
                  <span className="invite-card__value">{invitation.projects.join(', ')}</span>
                </div>
              )}
            </div>

            {invitation.message && (
              <blockquote className="invite-card__message">{invitation.message}</blockquote>
            )}

            {submitError && (
              <div className="invite-card__alert" role="alert">
                {submitError}
              </div>
            )}

            {invitation.existingUser && invitation.matchesAuthenticatedUser ? (
              <div className="invite-card__actions">
                <p className="invite-card__muted">
                  Signed in as <strong>{currentUserEmail}</strong>. Confirm to accept your new role
                  and workspace assignments.
                </p>
                <button
                  className="invite-card__primary-btn"
                  disabled={submitting}
                  onClick={() => void handleAcceptSession()}
                  type="button"
                >
                  {submitting ? 'Accepting...' : 'Accept Invitation'}
                </button>
              </div>
            ) : (
              <>
                <form className="invite-card__form" onSubmit={(e) => void handleAcceptWithPassword(e)}>
                  {!invitation.existingUser && (
                    <label className="invite-card__field">
                      <span>Display Name</span>
                      <input
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your full name"
                        type="text"
                        value={displayName}
                      />
                    </label>
                  )}

                  <label className="invite-card__field">
                    <span>
                      {invitation.existingUser
                        ? 'Enter your existing password to accept'
                        : 'Create Password (min. 8 characters)'}
                    </span>
                    <input
                      minLength={invitation.existingUser ? 1 : 8}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      type="password"
                      value={password}
                    />
                  </label>

                  {!invitation.existingUser && (
                    <label className="invite-card__field">
                      <span>Confirm Password</span>
                      <input
                        minLength={8}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        type="password"
                        value={confirmPassword}
                      />
                    </label>
                  )}

                  <button
                    className="invite-card__primary-btn"
                    disabled={submitting}
                    type="submit"
                  >
                    {submitting
                      ? 'Completing setup...'
                      : invitation.existingUser
                        ? 'Sign In & Accept Invitation'
                        : 'Create Account & Join'}
                  </button>
                </form>

                {googleConfigured && (
                  <>
                    <div className="invite-card__divider">
                      <span>or</span>
                    </div>

                    <a className="invite-card__google-btn" href={googleInviteUrl}>
                      <GoogleIcon />
                      <span>Continue with Google</span>
                    </a>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
