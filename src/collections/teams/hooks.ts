import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'

export const teamsHooks: NonNullable<CollectionConfig['hooks']> = {
  afterChange: [
    async ({ doc, req, operation }) => {
      void logAuditEvent({
        req,
        action: `teams.${operation}`,
        module: 'teams',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
          status: doc.status,
        },
      })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'teams.delete',
        module: 'teams',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          slug: doc.slug,
        },
      })
    },
  ],
}
