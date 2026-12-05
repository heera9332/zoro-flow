import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { dispatchTeamNotifications } from './feature'

export const teamsHooks: NonNullable<CollectionConfig['hooks']> = {
  afterChange: [
    async ({ doc, req, operation, previousDoc }) => {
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

      await dispatchTeamNotifications({ doc, req, operation, previousDoc })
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
