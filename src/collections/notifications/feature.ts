import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'

/**
 * Synchronizes `readAt` and protects immutable `recipient` and `type` fields on notification updates.
 */
export function prepareNotificationMutation({
  data,
  operation,
  originalDoc,
}: {
  data: Record<string, unknown>
  operation: 'create' | 'update'
  originalDoc?: Record<string, unknown>
}): Record<string, unknown> {
  if (data.read === true && !data.readAt) {
    data.readAt = new Date().toISOString()
  } else if (data.read === false) {
    data.readAt = null
  }

  if (operation === 'update' && originalDoc) {
    if ('recipient' in data) {
      const oldRecipient = getRelationId(originalDoc.recipient)
      const newRecipient = getRelationId(data.recipient)
      if (newRecipient !== undefined && String(newRecipient) !== String(oldRecipient)) {
        throw new Error('Notification recipient cannot be modified')
      }
    }
    if ('type' in data && data.type !== originalDoc.type) {
      throw new Error('Notification type cannot be modified')
    }
  }

  return data
}

export const notificationsEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/unread-count',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const count = await req.payload.count({
        collection: 'notifications',
        where: {
          and: [{ recipient: { equals: req.user.id } }, { read: { equals: false } }],
        },
        overrideAccess: true,
      })

      return Response.json({ unreadCount: count.totalDocs })
    },
  },
  {
    path: '/mark-all-read',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const now = new Date().toISOString()
      const unreadDocs = await req.payload.find({
        collection: 'notifications',
        where: {
          and: [{ recipient: { equals: req.user.id } }, { read: { equals: false } }],
        },
        depth: 0,
        limit: 500,
        overrideAccess: true,
      })

      for (const doc of unreadDocs.docs) {
        await req.payload.update({
          collection: 'notifications',
          id: doc.id,
          data: {
            read: true,
            readAt: now,
          },
          overrideAccess: true,
        })
      }

      return Response.json({
        success: true,
        updatedCount: unreadDocs.totalDocs,
      })
    },
  },
]
