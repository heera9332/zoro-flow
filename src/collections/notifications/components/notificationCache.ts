export type NotificationType =
  | 'task_assigned'
  | 'task_status_changed'
  | 'mention'
  | 'task_completed'
  | 'comment_reply'
  | 'due_date_reminder'
  | 'project_invitation'
  | 'project_updated'
  | 'team_membership'
  | 'team_updated'
  | 'new_joinee'
  | 'system'

export interface NotificationSender {
  id: string | number
  displayName?: string | null
  email?: string | null
}

export interface NotificationItem {
  id: string | number
  type: NotificationType
  title: string
  message?: string | null
  link?: string | null
  read: boolean
  createdAt: string
  sender?: NotificationSender | string | number | null
}

export type FilterTab = 'all' | 'unread'

export interface NotificationTabCache {
  items: NotificationItem[]
  fetchedAt: number
}

export interface UserNotificationCache {
  all: NotificationTabCache | null
  unread: NotificationTabCache | null
  unreadCount: number | null
  unreadFetchedAt: number
}

export const NOTIFICATION_CACHE_TTL_MS = 30_000
const STORAGE_KEY_PREFIX = 'zoroflow.notifications.cache.v1:'

const memoryCache = new Map<string, UserNotificationCache>()

function createEmptyUserCache(): UserNotificationCache {
  return {
    all: null,
    unread: null,
    unreadCount: null,
    unreadFetchedAt: 0,
  }
}

function getStorageKey(userId: string | number): string {
  return `${STORAGE_KEY_PREFIX}${String(userId)}`
}

function isValidTabCache(value: unknown): value is NotificationTabCache {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<NotificationTabCache>
  return Array.isArray(candidate.items) && typeof candidate.fetchedAt === 'number'
}

function readFromSessionStorage(userId: string | number): UserNotificationCache | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(getStorageKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<UserNotificationCache>
    if (!parsed || typeof parsed !== 'object') return null

    return {
      all: isValidTabCache(parsed.all) ? parsed.all : null,
      unread: isValidTabCache(parsed.unread) ? parsed.unread : null,
      unreadCount: typeof parsed.unreadCount === 'number' ? parsed.unreadCount : null,
      unreadFetchedAt: typeof parsed.unreadFetchedAt === 'number' ? parsed.unreadFetchedAt : 0,
    }
  } catch {
    return null
  }
}

function persistCache(userId: string | number, entry: UserNotificationCache): void {
  const key = String(userId)
  memoryCache.set(key, entry)

  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(getStorageKey(userId), JSON.stringify(entry))
  } catch {
    // Ignore storage quota or restricted-context errors
  }
}

export function isCacheFresh(
  fetchedAt: number | undefined | null,
  ttlMs = NOTIFICATION_CACHE_TTL_MS,
  now = Date.now()
): boolean {
  if (!fetchedAt || fetchedAt <= 0) return false
  return now - fetchedAt < ttlMs
}

export function readNotificationCache(userId: string | number): UserNotificationCache {
  const key = String(userId)
  const inMemory = memoryCache.get(key)
  if (inMemory) {
    return inMemory
  }

  const fromStorage = readFromSessionStorage(userId)
  if (fromStorage) {
    memoryCache.set(key, fromStorage)
    return fromStorage
  }

  const empty = createEmptyUserCache()
  memoryCache.set(key, empty)
  return empty
}

export function writeTabCache(
  userId: string | number,
  tab: FilterTab,
  items: NotificationItem[],
  now = Date.now()
): UserNotificationCache {
  const current = readNotificationCache(userId)
  const next: UserNotificationCache = {
    ...current,
    [tab]: {
      items,
      fetchedAt: now,
    },
  }
  persistCache(userId, next)
  return next
}

export function writeUnreadCountCache(
  userId: string | number,
  unreadCount: number,
  now = Date.now()
): UserNotificationCache {
  const current = readNotificationCache(userId)
  const next: UserNotificationCache = {
    ...current,
    unreadCount,
    unreadFetchedAt: now,
  }
  persistCache(userId, next)
  return next
}

/**
 * Marks cached notification lists as stale while preserving their items for instant SWR rendering.
 */
export function invalidateNotificationListsCache(userId: string | number): UserNotificationCache {
  const current = readNotificationCache(userId)
  const next: UserNotificationCache = {
    ...current,
    all: current.all ? { ...current.all, fetchedAt: 0 } : null,
    unread: current.unread ? { ...current.unread, fetchedAt: 0 } : null,
  }
  persistCache(userId, next)
  return next
}

export function applyReadToggleToCache(
  userId: string | number,
  item: NotificationItem,
  nextRead: boolean
): UserNotificationCache {
  const current = readNotificationCache(userId)

  const nextAll: NotificationTabCache | null = current.all
    ? {
        ...current.all,
        items: current.all.items.map((n) =>
          String(n.id) === String(item.id) ? { ...n, read: nextRead } : n
        ),
      }
    : null

  let nextUnread: NotificationTabCache | null = current.unread
  if (current.unread) {
    if (nextRead) {
      nextUnread = {
        ...current.unread,
        items: current.unread.items.filter((n) => String(n.id) !== String(item.id)),
      }
    } else {
      const exists = current.unread.items.some((n) => String(n.id) === String(item.id))
      nextUnread = {
        ...current.unread,
        items: exists
          ? current.unread.items.map((n) =>
              String(n.id) === String(item.id) ? { ...n, read: false } : n
            )
          : [{ ...item, read: false }, ...current.unread.items],
      }
    }
  }

  const nextUnreadCount =
    typeof current.unreadCount === 'number'
      ? Math.max(0, current.unreadCount + (nextRead ? -1 : 1))
      : current.unreadCount

  const next: UserNotificationCache = {
    ...current,
    all: nextAll,
    unread: nextUnread,
    unreadCount: nextUnreadCount,
  }
  persistCache(userId, next)
  return next
}

export function applyMarkAllReadToCache(userId: string | number): UserNotificationCache {
  const current = readNotificationCache(userId)
  const next: UserNotificationCache = {
    ...current,
    all: current.all
      ? {
          ...current.all,
          items: current.all.items.map((n) => ({ ...n, read: true })),
        }
      : null,
    unread: current.unread
      ? {
          ...current.unread,
          items: [],
        }
      : null,
    unreadCount: 0,
    unreadFetchedAt: Date.now(),
  }
  persistCache(userId, next)
  return next
}

export function clearNotificationCache(userId?: string | number): void {
  if (userId === undefined) {
    memoryCache.clear()
    if (typeof window !== 'undefined') {
      try {
        for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
          const key = window.sessionStorage.key(i)
          if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
            window.sessionStorage.removeItem(key)
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    return
  }

  memoryCache.delete(String(userId))
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(getStorageKey(userId))
    } catch {
      // Ignore storage errors
    }
  }
}
