import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import {
  dispatchNewJoineeNotifications,
  dispatchUserTeamNotifications,
  hydrateNotificationPreferences,
  protectGoogleAccountFields,
  preventSelfPrivilegeEscalation,
  syncNotificationPreferencesInput,
} from './feature'

export const usersHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      if (operation === 'update' && req.user && originalDoc) {
        await preventSelfPrivilegeEscalation({ data, req, originalDoc })
      }

      protectGoogleAccountFields({ data, req, operation, originalDoc })
      syncNotificationPreferencesInput(data)
      return data
    },
  ],
  afterRead: [
    ({ doc }) => {
      if (doc) {
        hydrateNotificationPreferences(doc)
      }
      return doc
    },
  ],
  afterChange: [
    async ({ doc, req, operation, previousDoc }) => {
      void logAuditEvent({
        req,
        action: `users.${operation}`,
        module: 'users',
        resourceId: String(doc.id),
        details: {
          email: doc.email,
          displayName: doc.displayName,
          status: doc.status,
        },
      })

      if (operation === 'update' && previousDoc && previousDoc.status !== doc.status) {
        void logAuditEvent({
          req,
          action: 'users.status_change',
          module: 'users',
          resourceId: String(doc.id),
          details: {
            email: doc.email,
            oldStatus: previousDoc.status,
            newStatus: doc.status,
          },
        })
      }

      await dispatchUserTeamNotifications({ doc, req, operation, previousDoc })
      await dispatchNewJoineeNotifications({ doc, req, operation })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'users.delete',
        module: 'users',
        resourceId: String(doc.id),
        details: {
          email: doc.email,
          displayName: doc.displayName,
        },
      })
    },
  ],
}
