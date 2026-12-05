import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { logAuditEvent } from '@/services/auditService'
import {
  dispatchCommentNotifications,
  inheritParentThreadContext,
  syncMentionsFromContent,
  validateCommentUpdateAuthorization,
} from './feature'

export const commentsHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    async ({ data, req, operation }) => {
      if (!data) return data

      if (operation === 'create' && req.user?.id && !data.author) {
        data.author = req.user.id
      }

      await inheritParentThreadContext(data, req)
      syncMentionsFromContent(data)

      if (operation === 'update') {
        data.isEdited = true
      }

      return data
    },
  ],
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      if (req.context?.skipScopeEnforcement || !req.user) {
        return data
      }

      if (operation === 'update' && originalDoc) {
        await validateCommentUpdateAuthorization({ data, req, originalDoc })
      }

      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      const mentionsCount = Array.isArray(doc.mentions) ? doc.mentions.length : 0
      await logAuditEvent({
        req,
        action: `comments.${operation}`,
        module: 'comments',
        resourceId: String(doc.id),
        details: {
          author: getRelationId(doc.author),
          task: getRelationId(doc.task),
          project: getRelationId(doc.project),
          parentComment: getRelationId(doc.parentComment),
          mentionsCount,
          isEdited: doc.isEdited,
        },
      })

      await dispatchCommentNotifications({ doc, req, operation })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'comments.delete',
        module: 'comments',
        resourceId: String(doc.id),
        details: {
          author: getRelationId(doc.author),
          task: getRelationId(doc.task),
          project: getRelationId(doc.project),
        },
      })
    },
  ],
}
