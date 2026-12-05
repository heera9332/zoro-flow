import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { logAuditEvent } from '@/services/auditService'
import { validateAndNormalizeNoteData } from '@/services/notesService'
import {
  createBulkNotifications,
  type CreateNotificationOptions,
} from '@/services/notificationService'

function extractIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  return values
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)
}

export const notesHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    ({ data, req, operation }) => {
      if (!data) return data
      if (operation === 'create') {
        if (req.user?.id) {
          data.owner = req.user.id
        }
        if (!data.visibility) {
          data.visibility = 'private'
        }
      }
      return data
    },
  ],
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      return validateAndNormalizeNoteData({
        payload: req.payload,
        req,
        data,
        operation,
        originalDoc,
      })
    },
  ],
  afterChange: [
    async ({ doc, req, operation, previousDoc }) => {
      const sharedIds = extractIds(doc.sharedWith)
      const prevSharedIds =
        operation === 'update' && previousDoc?.visibility === 'shared'
          ? new Set(extractIds(previousDoc.sharedWith).map(String))
          : new Set<string>()

      void logAuditEvent({
        req,
        action: `notes.${operation}`,
        module: 'notes',
        resourceId: String(doc.id),
        details: {
          visibility: doc.visibility,
          folderId: getRelationId(doc.folder) ?? null,
          sharedWithCount: sharedIds.length,
        },
      })

      if (doc.visibility === 'shared' && sharedIds.length > 0) {
        const newlyShared = sharedIds.filter((id) => !prevSharedIds.has(String(id)))
        if (newlyShared.length > 0) {
          const actorName =
            (req.user as { displayName?: string | null; email?: string } | null)?.displayName ||
            (req.user as { email?: string } | null)?.email ||
            'A team member'

          const notifications: CreateNotificationOptions[] = newlyShared.map((recipientId) => ({
            recipientId,
            senderId: req.user?.id ?? getRelationId(doc.owner) ?? null,
            type: 'system',
            title: `${actorName} shared a note with you: "${doc.title}"`,
            message: 'Click to open the shared note.',
            link: `/admin/collections/notes/${doc.id}`,
          }))

          await createBulkNotifications(req.payload, notifications, req)
        }
      }
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'notes.delete',
        module: 'notes',
        resourceId: String(doc.id),
        details: {
          visibility: doc.visibility,
        },
      })
    },
  ],
}
