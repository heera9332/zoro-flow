'use client'

import { Link, Popup, useAuth, useConfig } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import './NotificationBell.scss'

type NotificationType =
  | 'task_assigned'
  | 'mention'
  | 'task_completed'
  | 'comment_reply'
  | 'due_date_reminder'
  | 'project_invitation'
  | 'project_updated'
  | 'team_membership'
  | 'team_updated'
  | 'system'

interface NotificationSender {
  id: string | number
  displayName?: string | null
  email?: string | null
}

interface NotificationItem {
  id: string | number
  type: NotificationType
  title: string
  message?: string | null
  link?: string | null
  read: boolean
  createdAt: string
  sender?: NotificationSender | string | number | null
}

type FilterTab = 'all' | 'unread'

const TYPE_META: Record<
  NotificationType,
  { label: string; tone: 'accent' | 'warning' | 'error' | 'neutral' }
> = {
  task_assigned: { label: 'Task', tone: 'accent' },
  task_completed: { label: 'Completed', tone: 'accent' },
  mention: { label: 'Mention', tone: 'accent' },
  comment_reply: { label: 'Reply', tone: 'neutral' },
  due_date_reminder: { label: 'Reminder', tone: 'warning' },
  project_invitation: { label: 'Project', tone: 'accent' },
  project_updated: { label: 'Project', tone: 'neutral' },
  team_membership: { label: 'Team', tone: 'warning' },
  team_updated: { label: 'Team', tone: 'neutral' },
  system: { label: 'System', tone: 'error' },
}

function formatRelativeTime(dateInput: string): string {
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays}d ago`

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function getTimeBucket(dateInput: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return 'Earlier'

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86_400_000
  const ts = date.getTime()

  if (ts >= startOfToday) return 'Today'
  if (ts >= startOfYesterday) return 'Yesterday'
  return 'Earlier'
}

function BellIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
      width="16"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  )
}

function TypeIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'mention':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <circle cx="12" cy="12" r="4" />
          <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
        </svg>
      )
    case 'task_completed':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      )
    case 'comment_reply':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    case 'project_invitation':
    case 'project_updated':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
        </svg>
      )
    case 'team_membership':
    case 'team_updated':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case 'due_date_reminder':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      )
    case 'system':
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" x2="12" y1="8" y2="12" />
          <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
      )
    default:
      return (
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <rect height="18" rx="2" width="18" x="3" y="3" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      )
  }
}

function SettingsIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="14"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
      width="14"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

export function NotificationBell(): React.ReactElement | null {
  const { user } = useAuth()
  const {
    config: {
      admin: {
        routes: { account: accountRoute },
      },
      routes: { admin: adminRoute, api: apiRoute = '/api' },
    },
  } = useConfig()

  const userId = user?.id
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const fetchUnreadCount = useCallback(async () => {
    if (!userId) return
    try {
      const res = await fetch(`${apiRoute}/notifications/unread-count`, {
        credentials: 'include',
      })
      if (!res.ok) return
      const data = (await res.json()) as { unreadCount?: number }
      if (typeof data.unreadCount === 'number') {
        setUnreadCount(data.unreadCount)
      }
    } catch {
      // Ignore transient network errors during background polling
    }
  }, [apiRoute, userId])

  const fetchNotifications = useCallback(
    async (tab: FilterTab) => {
      if (!userId) return
      setIsLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({
          sort: '-createdAt',
          limit: '25',
          depth: '1',
        })
        params.set('where[recipient][equals]', String(userId))
        if (tab === 'unread') {
          params.set('where[read][equals]', 'false')
        }

        const res = await fetch(`${apiRoute}/notifications?${params.toString()}`, {
          credentials: 'include',
        })
        if (!res.ok) {
          throw new Error('Failed to load notifications')
        }
        const data = (await res.json()) as { docs?: NotificationItem[] }
        setItems(Array.isArray(data.docs) ? data.docs : [])
      } catch {
        setError('Could not load notifications')
      } finally {
        setIsLoading(false)
      }
    },
    [apiRoute, userId]
  )

  useEffect(() => {
    if (!userId) return
    let active = true

    const loadCount = () => {
      void fetch(`${apiRoute}/notifications/unread-count`, {
        credentials: 'include',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { unreadCount?: number } | null) => {
          if (active && typeof data?.unreadCount === 'number') {
            setUnreadCount(data.unreadCount)
          }
        })
        .catch(() => {
          // Ignore transient network errors during background polling
        })
    }

    loadCount()

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadCount()
      }
    }, 30_000)

    const handleFocus = () => {
      loadCount()
    }
    window.addEventListener('focus', handleFocus)

    return () => {
      active = false
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [apiRoute, userId])

  const handleOpenPanel = useCallback(() => {
    setIsOpen(true)
    void fetchUnreadCount()
    void fetchNotifications(activeTab)
  }, [activeTab, fetchNotifications, fetchUnreadCount])

  const handleTabChange = useCallback(
    (nextTab: FilterTab) => {
      setActiveTab(nextTab)
      void fetchNotifications(nextTab)
    },
    [fetchNotifications]
  )

  const handleToggleRead = useCallback(
    async (item: NotificationItem, nextRead: boolean) => {
      setItems((prev) => {
        if (activeTab === 'unread' && nextRead) {
          return prev.filter((n) => n.id !== item.id)
        }
        return prev.map((n) => (n.id === item.id ? { ...n, read: nextRead } : n))
      })
      setUnreadCount((prev) => Math.max(0, prev + (nextRead ? -1 : 1)))

      try {
        const res = await fetch(`${apiRoute}/notifications/${item.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ read: nextRead }),
        })
        if (!res.ok) {
          throw new Error('Failed to update notification')
        }
      } catch {
        void fetchUnreadCount()
        void fetchNotifications(activeTab)
      }
    },
    [activeTab, apiRoute, fetchNotifications, fetchUnreadCount]
  )

  const handleMarkAllRead = useCallback(async () => {
    if (unreadCount === 0 || isMarkingAll) return
    setIsMarkingAll(true)
    try {
      const res = await fetch(`${apiRoute}/notifications/mark-all-read`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) {
        throw new Error('Failed to mark all notifications as read')
      }
      setUnreadCount(0)
      setItems((prev) =>
        activeTab === 'unread' ? [] : prev.map((n) => ({ ...n, read: true }))
      )
    } catch {
      void fetchUnreadCount()
      void fetchNotifications(activeTab)
    } finally {
      setIsMarkingAll(false)
    }
  }, [activeTab, apiRoute, fetchNotifications, fetchUnreadCount, isMarkingAll, unreadCount])

  const groupedItems = useMemo(() => {
    const groups: Record<'Today' | 'Yesterday' | 'Earlier', NotificationItem[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    }
    for (const item of items) {
      groups[getTimeBucket(item.createdAt)].push(item)
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .filter((label) => groups[label].length > 0)
      .map((label) => ({ label, docs: groups[label] }))
  }, [items])

  if (!userId) {
    return null
  }

  const allNotificationsUrl = formatAdminURL({
    adminRoute,
    path: '/collections/notifications',
  })
  const preferencesUrl = formatAdminURL({
    adminRoute,
    path: accountRoute,
  })
  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  return (
    <Popup
      button={
        <span
          aria-label={
            unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
          }
          className={
            isOpen
              ? 'notification-bell__trigger notification-bell__trigger--open'
              : 'notification-bell__trigger'
          }
          title="Notifications"
        >
          <BellIcon />
          {unreadCount > 0 && (
            <span className="notification-bell__badge">{badgeLabel}</span>
          )}
        </span>
      }
      buttonType="custom"
      className="notification-bell"
      horizontalAlign="right"
      id="jira-notification-panel"
      onToggleClose={() => setIsOpen(false)}
      onToggleOpen={handleOpenPanel}
      portalClassName="notification-panel-portal"
      render={() => (
        <div className="notification-panel">
          <div className="notification-panel__header">
            <div className="notification-panel__title-group">
              <h3 className="notification-panel__title">Notifications</h3>
              {unreadCount > 0 && (
                <span className="notification-panel__unread-pill">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="notification-panel__header-actions">
              <button
                className="notification-panel__action-btn"
                data-popup-prevent-close
                disabled={unreadCount === 0 || isMarkingAll}
                onClick={() => void handleMarkAllRead()}
                type="button"
              >
                {isMarkingAll ? 'Marking...' : 'Mark all read'}
              </button>
              <Link
                aria-label="Notification preferences"
                className="notification-panel__icon-link"
                href={preferencesUrl}
                prefetch={false}
                title="Notification preferences"
              >
                <SettingsIcon />
              </Link>
            </div>
          </div>

          <div className="notification-panel__tabs" role="tablist">
            <button
              aria-selected={activeTab === 'all'}
              className={
                activeTab === 'all'
                  ? 'notification-panel__tab notification-panel__tab--active'
                  : 'notification-panel__tab'
              }
              data-popup-prevent-close
              onClick={() => handleTabChange('all')}
              role="tab"
              type="button"
            >
              All
            </button>
            <button
              aria-selected={activeTab === 'unread'}
              className={
                activeTab === 'unread'
                  ? 'notification-panel__tab notification-panel__tab--active'
                  : 'notification-panel__tab'
              }
              data-popup-prevent-close
              onClick={() => handleTabChange('unread')}
              role="tab"
              type="button"
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span className="notification-panel__tab-count">{badgeLabel}</span>
              )}
            </button>
          </div>

          <div className="notification-panel__body">
            {isLoading ? (
              <div className="notification-panel__state">
                <span className="notification-panel__state-desc">
                  Loading notifications...
                </span>
              </div>
            ) : error ? (
              <div className="notification-panel__state">
                <span className="notification-panel__state-title">{error}</span>
                <button
                  className="notification-panel__retry-btn"
                  data-popup-prevent-close
                  onClick={() => void fetchNotifications(activeTab)}
                  type="button"
                >
                  Retry
                </button>
              </div>
            ) : groupedItems.length === 0 ? (
              <div className="notification-panel__state">
                <span className="notification-panel__state-title">
                  {activeTab === 'unread' ? 'No unread notifications' : "You're all caught up!"}
                </span>
                <span className="notification-panel__state-desc">
                  {activeTab === 'unread'
                    ? 'Switch to All to see previous updates.'
                    : 'New activity across tasks, projects, and teams will appear here.'}
                </span>
              </div>
            ) : (
              groupedItems.map((group) => (
                <div key={group.label}>
                  <div className="notification-panel__section-label">{group.label}</div>
                  <ul className="notification-panel__list">
                    {group.docs.map((item) => {
                      const meta = TYPE_META[item.type] || TYPE_META.system
                      const senderObj =
                        item.sender && typeof item.sender === 'object'
                          ? item.sender
                          : undefined
                      const senderName =
                        senderObj?.displayName || senderObj?.email || undefined
                      const targetHref =
                        item.link ||
                        formatAdminURL({
                          adminRoute,
                          path: `/collections/notifications/${item.id}`,
                        })

                      return (
                        <li
                          className={
                            item.read
                              ? 'notification-panel__item'
                              : 'notification-panel__item notification-panel__item--unread'
                          }
                          key={String(item.id)}
                        >
                          <Link
                            className="notification-panel__item-link"
                            href={targetHref}
                            onClick={() => {
                              if (!item.read) {
                                void handleToggleRead(item, true)
                              }
                            }}
                            prefetch={false}
                          >
                            <span
                              className={
                                meta.tone === 'neutral'
                                  ? 'notification-panel__avatar'
                                  : `notification-panel__avatar notification-panel__avatar--${meta.tone}`
                              }
                            >
                              <TypeIcon type={item.type} />
                            </span>

                            <span className="notification-panel__item-content">
                              <span className="notification-panel__item-meta">
                                <span className="notification-panel__type-tag">
                                  {meta.label}
                                </span>
                                <span className="notification-panel__time">
                                  {formatRelativeTime(item.createdAt)}
                                </span>
                              </span>

                              <span className="notification-panel__item-title">
                                {item.title}
                              </span>

                              {item.message && (
                                <span className="notification-panel__item-message">
                                  {item.message}
                                </span>
                              )}

                              {senderName && (
                                <span className="notification-panel__item-sender">
                                  From {senderName}
                                </span>
                              )}
                            </span>
                          </Link>

                          <button
                            aria-label={item.read ? 'Mark as unread' : 'Mark as read'}
                            className="notification-panel__dot-btn"
                            data-popup-prevent-close
                            onClick={() => void handleToggleRead(item, !item.read)}
                            title={item.read ? 'Mark as unread' : 'Mark as read'}
                            type="button"
                          >
                            <span
                              className={
                                item.read
                                  ? 'notification-panel__dot notification-panel__dot--read'
                                  : 'notification-panel__dot'
                              }
                            />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>

          <div className="notification-panel__footer">
            <Link
              className="notification-panel__footer-link"
              href={allNotificationsUrl}
              prefetch={false}
            >
              View all notifications
            </Link>
            <Link
              className="notification-panel__footer-link"
              href={preferencesUrl}
              prefetch={false}
            >
              Preferences
            </Link>
          </div>
        </div>
      )}
      size="large"
      verticalAlign="bottom"
    />
  )
}
