import { beforeEach, describe, expect, it } from 'vitest'
import {
  NOTIFICATION_CACHE_TTL_MS,
  type NotificationItem,
  applyMarkAllReadToCache,
  applyReadToggleToCache,
  clearNotificationCache,
  invalidateNotificationListsCache,
  isCacheFresh,
  readNotificationCache,
  writeTabCache,
  writeUnreadCountCache,
} from '@/collections/notifications/components/notificationCache'

const sampleItems: NotificationItem[] = [
  {
    id: 1,
    type: 'task_assigned',
    title: 'Assigned to Task 1',
    read: false,
    createdAt: '2026-12-07T10:00:00.000Z',
  },
  {
    id: 2,
    type: 'task_completed',
    title: 'Completed Task 2',
    read: true,
    createdAt: '2026-12-07T09:00:00.000Z',
  },
]

describe('Notification Panel Client Cache', () => {
  beforeEach(() => {
    clearNotificationCache()
    window.sessionStorage.clear()
  })

  it('isolates cached notifications and unread counts per user and persists in sessionStorage', () => {
    const now = 1_700_000_000_000
    writeUnreadCountCache(101, 3, now)
    writeTabCache(101, 'all', sampleItems, now)
    writeUnreadCountCache(202, 0, now)

    const user1Cache = readNotificationCache(101)
    const user2Cache = readNotificationCache(202)

    expect(user1Cache.unreadCount).toBe(3)
    expect(user1Cache.all?.items).toHaveLength(2)
    expect(user2Cache.unreadCount).toBe(0)
    expect(user2Cache.all).toBeNull()

    // Clear in-memory map only via simulated reload check: verify sessionStorage restores user 101
    const storedRaw = window.sessionStorage.getItem('zoroflow.notifications.cache.v1:101')
    expect(storedRaw).toBeTruthy()
    expect(JSON.parse(storedRaw!).unreadCount).toBe(3)
  })

  it('handles TTL freshness and SWR invalidation without dropping cached items', () => {
    const t0 = 1_700_000_000_000
    writeTabCache(101, 'all', sampleItems, t0)

    expect(isCacheFresh(t0, NOTIFICATION_CACHE_TTL_MS, t0 + 5_000)).toBe(true)
    expect(isCacheFresh(t0, NOTIFICATION_CACHE_TTL_MS, t0 + NOTIFICATION_CACHE_TTL_MS)).toBe(false)

    const invalidated = invalidateNotificationListsCache(101)
    expect(invalidated.all?.items).toHaveLength(2)
    expect(invalidated.all?.fetchedAt).toBe(0)
    expect(isCacheFresh(invalidated.all?.fetchedAt, NOTIFICATION_CACHE_TTL_MS, t0 + 1_000)).toBe(
      false
    )
  })

  it('synchronizes read toggles and mark-all-read across all, unread, and unreadCount caches', () => {
    const now = 1_700_000_000_000
    writeUnreadCountCache(101, 1, now)
    writeTabCache(101, 'all', sampleItems, now)
    writeTabCache(101, 'unread', [sampleItems[0]], now)

    const afterRead = applyReadToggleToCache(101, sampleItems[0], true)
    expect(afterRead.unreadCount).toBe(0)
    expect(afterRead.all?.items.find((n) => n.id === 1)?.read).toBe(true)
    expect(afterRead.unread?.items).toHaveLength(0)

    const afterUnread = applyReadToggleToCache(101, sampleItems[0], false)
    expect(afterUnread.unreadCount).toBe(1)
    expect(afterUnread.all?.items.find((n) => n.id === 1)?.read).toBe(false)
    expect(afterUnread.unread?.items).toHaveLength(1)

    const afterMarkAll = applyMarkAllReadToCache(101)
    expect(afterMarkAll.unreadCount).toBe(0)
    expect(afterMarkAll.all?.items.every((n) => n.read)).toBe(true)
    expect(afterMarkAll.unread?.items).toHaveLength(0)
  })

  it('recovers gracefully from malformed sessionStorage entries and clears on logout', () => {
    window.sessionStorage.setItem('zoroflow.notifications.cache.v1:303', '{broken-json')
    const recovered = readNotificationCache(303)
    expect(recovered.all).toBeNull()
    expect(recovered.unreadCount).toBeNull()

    writeUnreadCountCache(303, 2)
    clearNotificationCache(303)
    expect(window.sessionStorage.getItem('zoroflow.notifications.cache.v1:303')).toBeNull()
    expect(readNotificationCache(303).unreadCount).toBeNull()
  })
})
