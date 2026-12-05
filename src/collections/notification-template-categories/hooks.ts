import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { guardNotificationTemplateCategoryUpdate } from './feature'

export const notificationTemplateCategoriesHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeDelete: [
    async ({ req, id }) => {
      const category = await req.payload.findByID({
        collection: 'notification-template-categories',
        id,
        overrideAccess: true,
      })
      if (category?.isSystem) {
        throw new Error('System notification template categories cannot be deleted')
      }
    },
  ],
  beforeChange: [
    async ({ data, originalDoc, operation }) => {
      if (operation === 'update' && originalDoc) {
        return guardNotificationTemplateCategoryUpdate({ data, originalDoc })
      }
      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      await logAuditEvent({
        req,
        action: `notification-template-categories.${operation}`,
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
        action: 'notification-template-categories.delete',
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
