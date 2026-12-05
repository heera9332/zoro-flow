import type { CollectionConfig } from 'payload'
import { applyAutoSlug } from '@/hooks/autoSlug'
import { logAuditEvent } from '@/services/auditService'

export const tagsHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    ({ data }) => {
      if (!data) return data
      applyAutoSlug(data, 'name')
      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      void logAuditEvent({
        req,
        action: `tags.${operation}`,
        module: 'tags',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
          applicableTo: doc.applicableTo,
        },
      })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'tags.delete',
        module: 'tags',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
        },
      })
    },
  ],
}
