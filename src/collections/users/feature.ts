import type { CollectionConfig, PayloadRequest, Where } from 'payload'
import { hasPermission } from '@/access/rbac'
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  deepMergePreferences,
} from '@/constants/notificationPreferences'

export { DEFAULT_NOTIFICATION_PREFERENCES, deepMergePreferences }

/**
 * Reverts self-modified privileged fields (`roles`, `teams`, `status`) when the actor lacks `roles.manage_permissions`.
 */
export async function preventSelfPrivilegeEscalation({
  data,
  req,
  originalDoc,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
  originalDoc: Record<string, unknown>
}): Promise<void> {
  if (!req.user) return

  const isSelf = String(req.user.id) === String(originalDoc.id)
  const canManageRoles = await hasPermission(req, 'roles.manage_permissions')

  if (isSelf && !canManageRoles) {
    if ('roles' in data) {
      data.roles = originalDoc.roles
    }
    if ('teams' in data) {
      data.teams = originalDoc.teams
    }
    if ('status' in data) {
      data.status = originalDoc.status
    }
  }
}

/**
 * Flattens virtual `notificationPreferences` payload into per-category group fields before persistence.
 */
export function syncNotificationPreferencesInput(data: Record<string, unknown>): void {
  const prefs = data?.notificationPreferences
  if (!prefs || typeof prefs !== 'object') return

  for (const [catKey, catValue] of Object.entries(prefs as Record<string, unknown>)) {
    const existingGroup =
      data[catKey] && typeof data[catKey] === 'object'
        ? (data[catKey] as Record<string, unknown>)
        : {}
    const incomingGroup =
      catValue && typeof catValue === 'object' ? (catValue as Record<string, unknown>) : {}

    data[catKey] = {
      ...existingGroup,
      ...incomingGroup,
    }
  }
}

/**
 * Computes virtual `notificationPreferences` from stored category groups on read.
 */
export function hydrateNotificationPreferences(doc: Record<string, unknown>): void {
  doc.notificationPreferences = deepMergePreferences(DEFAULT_NOTIFICATION_PREFERENCES, {
    accountAndSecurity: doc.accountAndSecurity,
    projects: doc.projects,
    issuesAndTasks: doc.issuesAndTasks,
    commentsAndMentions: doc.commentsAndMentions,
    assignments: doc.assignments,
    activityAndUpdates: doc.activityAndUpdates,
    approvals: doc.approvals,
    deadlinesAndReminders: doc.deadlinesAndReminders,
    billingAndPayments: doc.billingAndPayments,
    systemAndInfrastructure: doc.systemAndInfrastructure,
    productUpdates: doc.productUpdates,
    marketing: doc.marketing,
  })
}

export const usersEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/notification-preferences',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const user = await req.payload.findByID({
        collection: 'users',
        id: req.user.id,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const preferences = deepMergePreferences(
        DEFAULT_NOTIFICATION_PREFERENCES,
        user?.notificationPreferences
      )

      return Response.json({ preferences })
    },
  },
  {
    path: '/notification-preferences',
    method: 'patch',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      let body: Record<string, unknown> | undefined
      try {
        const rawReq = req as PayloadRequest & { data?: unknown; body?: unknown }
        body =
          typeof req.json === 'function'
            ? ((await req.json()) as Record<string, unknown>)
            : ((rawReq.data || rawReq.body) as Record<string, unknown>)
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }

      if (!body || typeof body !== 'object') {
        return Response.json({ error: 'Invalid preferences payload' }, { status: 400 })
      }

      const existingUser = await req.payload.findByID({
        collection: 'users',
        id: req.user.id,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const currentMerged = deepMergePreferences(
        DEFAULT_NOTIFICATION_PREFERENCES,
        existingUser?.notificationPreferences
      )

      const incomingPreferences = (body.preferences || body) as Record<string, unknown>
      const updatedPreferences = deepMergePreferences(currentMerged, incomingPreferences)

      const updatedUser = await req.payload.update({
        collection: 'users',
        id: req.user.id,
        data: {
          notificationPreferences: updatedPreferences,
        },
        overrideAccess: true,
        req,
      })

      return Response.json({
        success: true,
        preferences: updatedUser.notificationPreferences,
      })
    },
  },
  {
    path: '/mention-search',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const query = (
        req.searchParams?.get('query') ||
        (typeof req.query?.query === 'string' ? req.query.query : '') ||
        ''
      ).trim()

      const where: Where = {
        status: { equals: 'active' },
      }

      if (query) {
        where.or = [{ displayName: { contains: query } }, { email: { contains: query } }]
      }

      const results = await req.payload.find({
        collection: 'users',
        where,
        depth: 0,
        limit: 20,
        overrideAccess: true,
      })

      const users = results.docs.map((u) => ({
        id: u.id,
        displayName: u.displayName || '',
        email: u.email,
      }))

      return Response.json({ docs: users, users })
    },
  },
]
