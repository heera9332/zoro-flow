'use client'

import { Gutter, useConfig } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useEffect, useState } from 'react'
import './InviteUserBanner.scss'

interface OptionItem {
  id: number | string
  label: string
}

export const InviteUserBanner: React.FC = () => {
  const { config } = useConfig()
  const apiRoute = config?.routes?.api || '/api'

  const [open, setOpen] = useState(false)
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [roles, setRoles] = useState<OptionItem[]>([])
  const [teams, setTeams] = useState<OptionItem[]>([])
  const [projects, setProjects] = useState<OptionItem[]>([])

  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [selectedTeams, setSelectedTeams] = useState<string[]>([])
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [message, setMessage] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdUrl, setCreatedUrl] = useState<string | null>(null)
  const [deliveryInfo, setDeliveryInfo] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open || roles.length > 0) return

    let cancelled = false
    const loadOptions = async () => {
      setLoadingOptions(true)
      try {
        const [rolesRes, teamsRes, projectsRes] = await Promise.all([
          fetch(formatAdminURL({ apiRoute, path: '/roles?limit=100&where[status][equals]=active' }), {
            credentials: 'include',
          }),
          fetch(formatAdminURL({ apiRoute, path: '/teams?limit=100&where[status][equals]=active' }), {
            credentials: 'include',
          }),
          fetch(
            formatAdminURL({
              apiRoute,
              path: '/projects?limit=100&where[status][not_equals]=archived',
            }),
            { credentials: 'include' },
          ),
        ])

        if (cancelled) return

        const rolesJson = rolesRes.ok
          ? ((await rolesRes.json()) as { docs?: Array<{ id: number | string; name: string }> })
          : { docs: [] }
        const teamsJson = teamsRes.ok
          ? ((await teamsRes.json()) as { docs?: Array<{ id: number | string; name: string }> })
          : { docs: [] }
        const projectsJson = projectsRes.ok
          ? ((await projectsRes.json()) as { docs?: Array<{ id: number | string; title: string }> })
          : { docs: [] }

        if (!cancelled) {
          setRoles((rolesJson.docs || []).map((r) => ({ id: r.id, label: r.name })))
          setTeams((teamsJson.docs || []).map((t) => ({ id: t.id, label: t.name })))
          setProjects((projectsJson.docs || []).map((p) => ({ id: p.id, label: p.title })))
        }
      } catch {
        // Ignore non-fatal fetch errors
      } finally {
        if (!cancelled) {
          setLoadingOptions(false)
        }
      }
    }

    void loadOptions()

    return () => {
      cancelled = true
    }
  }, [apiRoute, open, roles.length])

  const toggleSelection = (
    id: string,
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    setter(current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setCreatedUrl(null)
    setDeliveryInfo(null)
    setCopied(false)

    if (!email.trim()) {
      setError('Email address is required.')
      return
    }
    if (selectedRoles.length === 0) {
      setError('Please select at least one role.')
      return
    }

    setSubmitting(true)
    try {
      const toIds = (vals: string[]) =>
        vals.map((v) => (Number.isNaN(Number(v)) ? v : Number(v)))

      const res = await fetch(formatAdminURL({ apiRoute, path: '/invitations/send' }), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          displayName: displayName.trim() || undefined,
          roles: toIds(selectedRoles),
          teams: toIds(selectedTeams),
          projects: toIds(selectedProjects),
          message: message.trim() || undefined,
        }),
      })

      const data = (await res.json().catch(() => ({}))) as {
        inviteUrl?: string
        emailDeliveryStatus?: string
        error?: string
      }

      if (!res.ok) {
        setError(data.error || 'Failed to send invitation.')
        return
      }

      setCreatedUrl(data.inviteUrl || null)
      setDeliveryInfo(
        data.emailDeliveryStatus === 'sent'
          ? `Invitation sent to ${email.trim()}.`
          : `Invitation created for ${email.trim()}. Share the invite link below.`,
      )
      setEmail('')
      setDisplayName('')
      setSelectedRoles([])
      setSelectedTeams([])
      setSelectedProjects([])
      setMessage('')
    } catch {
      setError('Network error while creating invitation.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async () => {
    if (!createdUrl) return
    try {
      await navigator.clipboard.writeText(createdUrl)
      setCopied(true)
    } catch {
      setError('Could not copy invite link.')
    }
  }

  return (
    <Gutter>
      <div className="invite-user-banner">
        <div className="invite-user-banner__top">
          <div>
            <h3 className="invite-user-banner__title">Invite User to Workspace</h3>
            <p className="invite-user-banner__subtitle">
              Invite a new or existing user with a required role and optional team and project
              assignments.
            </p>
          </div>
          <button
            className="invite-user-banner__toggle"
            onClick={() => setOpen((prev) => !prev)}
            type="button"
          >
            {open ? 'Hide Invite Form' : '+ Quick Invite'}
          </button>
        </div>

        {open && (
          <form className="invite-user-banner__form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="invite-user-banner__grid">
              <label className="invite-user-banner__field">
                <span>Email *</span>
                <input
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  required
                  type="email"
                  value={email}
                />
              </label>

              <label className="invite-user-banner__field">
                <span>Display Name (Optional)</span>
                <input
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jane Doe"
                  type="text"
                  value={displayName}
                />
              </label>
            </div>

            {loadingOptions ? (
              <p className="invite-user-banner__muted">Loading roles, teams, and projects...</p>
            ) : (
              <div className="invite-user-banner__selectors">
                <div className="invite-user-banner__group">
                  <span className="invite-user-banner__group-label">Roles * (Required)</span>
                  <div className="invite-user-banner__chips">
                    {roles.map((r) => {
                      const idStr = String(r.id)
                      const active = selectedRoles.includes(idStr)
                      return (
                        <button
                          className={`invite-user-banner__chip ${active ? 'invite-user-banner__chip--active' : ''}`}
                          key={idStr}
                          onClick={() => toggleSelection(idStr, selectedRoles, setSelectedRoles)}
                          type="button"
                        >
                          {r.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="invite-user-banner__group">
                  <span className="invite-user-banner__group-label">Teams (Optional)</span>
                  <div className="invite-user-banner__chips">
                    {teams.length === 0 ? (
                      <span className="invite-user-banner__muted">No active teams available</span>
                    ) : (
                      teams.map((t) => {
                        const idStr = String(t.id)
                        const active = selectedTeams.includes(idStr)
                        return (
                          <button
                            className={`invite-user-banner__chip ${active ? 'invite-user-banner__chip--active' : ''}`}
                            key={idStr}
                            onClick={() => toggleSelection(idStr, selectedTeams, setSelectedTeams)}
                            type="button"
                          >
                            {t.label}
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>

                <div className="invite-user-banner__group">
                  <span className="invite-user-banner__group-label">Projects (Optional)</span>
                  <div className="invite-user-banner__chips">
                    {projects.length === 0 ? (
                      <span className="invite-user-banner__muted">No active projects available</span>
                    ) : (
                      projects.map((p) => {
                        const idStr = String(p.id)
                        const active = selectedProjects.includes(idStr)
                        return (
                          <button
                            className={`invite-user-banner__chip ${active ? 'invite-user-banner__chip--active' : ''}`}
                            key={idStr}
                            onClick={() =>
                              toggleSelection(idStr, selectedProjects, setSelectedProjects)
                            }
                            type="button"
                          >
                            {p.label}
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            <label className="invite-user-banner__field">
              <span>Personal Message (Optional)</span>
              <textarea
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Welcome to the workspace!"
                rows={2}
                value={message}
              />
            </label>

            {error && (
              <div className="invite-user-banner__alert invite-user-banner__alert--error" role="alert">
                {error}
              </div>
            )}

            {deliveryInfo && (
              <div
                className="invite-user-banner__alert invite-user-banner__alert--success"
                role="status"
              >
                <div>{deliveryInfo}</div>
                {createdUrl && (
                  <div className="invite-user-banner__copy-row">
                    <input readOnly type="text" value={createdUrl} />
                    <button onClick={() => void handleCopy()} type="button">
                      {copied ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="invite-user-banner__submit-row">
              <button
                className="invite-user-banner__submit"
                disabled={submitting}
                type="submit"
              >
                {submitting ? 'Sending Invitation...' : 'Send Invitation'}
              </button>
              {createdUrl && (
                <button
                  className="invite-user-banner__refresh"
                  onClick={() => window.location.reload()}
                  type="button"
                >
                  Refresh List
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </Gutter>
  )
}
