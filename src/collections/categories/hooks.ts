import type { CollectionConfig } from 'payload'
import { applyAutoSlug } from '@/hooks/autoSlug'
import { logAuditEvent } from '@/services/auditService'

export const categoriesHooks: NonNullable<CollectionConfig['hooks']> = {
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
        action: `categories.${operation}`,
        module: 'categories',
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
        action: 'categories.delete',
        module: 'categories',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
        },
      })
    },
  ],
}
