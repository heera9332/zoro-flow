import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { validateAndFormatNotificationTemplate } from './feature'

export const notificationTemplatesHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeDelete: [
    async ({ req, id }) => {
      const template = await req.payload.findByID({
        collection: 'notification-templates',
        id,
        overrideAccess: true,
      })
      if (template?.isSystem) {
        throw new Error('System notification templates cannot be deleted')
      }
    },
  ],
  beforeChange: [
    async ({ data, originalDoc, operation }) => {
      if (!data) return data
      return validateAndFormatNotificationTemplate({ data, originalDoc, operation })
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      await logAuditEvent({
        req,
        action: `notification-templates.${operation}`,
        module: 'notifications',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          key: doc.key,
          slug: doc.slug,
          type: doc.type,
        },
      })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'notification-templates.delete',
        module: 'notifications',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          key: doc.key,
          slug: doc.slug,
        },
      })
    },
  ],
}
