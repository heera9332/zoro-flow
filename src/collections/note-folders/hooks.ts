import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { logAuditEvent } from '@/services/auditService'
import {
  reparentChildrenOnFolderDelete,
  validateNoteFolderParent,
} from '@/services/notesService'

export const noteFoldersHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    ({ data, req, operation }) => {
      if (!data) return data
      if (operation === 'create' && req.user?.id) {
        data.owner = req.user.id
      }
      return data
    },
  ],
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      if (req.context?.skipNoteFolderValidation) {
        return data
      }

      if (operation === 'create' && req.user?.id) {
        data.owner = req.user.id
      } else if (operation === 'update' && originalDoc) {
        data.owner = originalDoc.owner
      }

      const ownerId = getRelationId(data.owner ?? originalDoc?.owner)
      const parentId = getRelationId('parent' in data ? data.parent : originalDoc?.parent)

      if (ownerId !== undefined) {
        await validateNoteFolderParent({
          payload: req.payload,
          req,
          folderId: originalDoc?.id,
          parentId: parentId ?? null,
          ownerId,
        })
      }

      return data
    },
  ],
  beforeDelete: [
    async ({ req, id }) => {
      await reparentChildrenOnFolderDelete({
        payload: req.payload,
        req,
        folderId: id,
      })
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      void logAuditEvent({
        req,
        action: `note-folders.${operation}`,
        module: 'note-folders',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
          parent: getRelationId(doc.parent) ?? null,
        },
      })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'note-folders.delete',
        module: 'note-folders',
        resourceId: String(doc.id),
        details: {
          name: doc.name,
        },
      })
    },
  ],
}
