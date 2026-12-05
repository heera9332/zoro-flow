import type { CollectionConfig } from 'payload'
import { applyAutoSlug } from '@/hooks/autoSlug'
import { logAuditEvent } from '@/services/auditService'

export const taskStatusesHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    ({ data, operation, originalDoc }) => {
      if (!data) return data
      applyAutoSlug(data, 'name')

      if (operation === 'update' && originalDoc?.isSystem) {
        if ('slug' in data && data.slug !== originalDoc.slug) {
          data.slug = originalDoc.slug
        }
        data.isSystem = true
      }

      return data
    },
  ],
  beforeDelete: [
    async ({ id, req }) => {
      const statusDoc = await req.payload.findByID({
        collection: 'task-statuses',
        id,
        depth: 0,
        overrideAccess: true,
      })

      if (statusDoc?.isSystem) {
        throw new Error('Default system task statuses cannot be deleted')
      }

      if (statusDoc?.slug) {
        const linkedTasks = await req.payload.find({
          collection: 'tasks',
          where: {
            status: {
              equals: statusDoc.slug,
            },
          },
          depth: 0,
          limit: 1,
          overrideAccess: true,
        })

        if (linkedTasks.totalDocs > 0) {
          throw new Error('Move or delete tasks in this status before deleting the status')
        }
      }
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      void logAuditEvent({
        req,
        action: `task_statuses.${operation}`,
        module: 'task-statuses',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
          order: doc.order,
          isVisible: doc.isVisible,
        },
      })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'task_statuses.delete',
        module: 'task-statuses',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
        },
      })
    },
  ],
}
