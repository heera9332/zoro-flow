import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { prepareNotificationMutation } from './feature'

export const notificationsHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeChange: [
    ({ data, operation, originalDoc }) => {
      if (!data) return data
      return prepareNotificationMutation({ data, operation, originalDoc })
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      if (operation === 'update') {
        await logAuditEvent({
          req,
          action: 'notifications.update',
          module: 'notifications',
          resourceId: String(doc.id),
          details: {
            read: doc.read,
          },
        })
      }
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'notifications.delete',
        module: 'notifications',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
        },
      })
    },
  ],
}
