import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { applyAutoSlug } from '@/hooks/autoSlug'
import { enforceRecordScope } from '@/hooks/enforceRecordScope'
import { logAuditEvent } from '@/services/auditService'
import { dispatchProjectNotifications, validateProjectAssignment } from './feature'

export const projectsHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    ({ data, req, operation }) => {
      if (!data) return data
      if (operation === 'create' && req.user?.id && !data.owner) {
        data.owner = req.user.id
      }
      applyAutoSlug(data, 'title')
      return data
    },
  ],
  beforeChange: [
    enforceRecordScope('projects.create', 'owner', 'team'),
    async ({ data, req, operation, originalDoc }) => {
      if (req.context?.skipScopeEnforcement || !req.user) {
        return data
      }
      await validateProjectAssignment({ data, req, operation, originalDoc })
      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation, previousDoc }) => {
      await logAuditEvent({
        req,
        action: `projects.${operation}`,
        module: 'projects',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
          status: doc.status,
          category: getRelationId(doc.category),
          owner: getRelationId(doc.owner),
          team: getRelationId(doc.team),
        },
      })

      await dispatchProjectNotifications({ doc, req, operation, previousDoc })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'projects.delete',
        module: 'projects',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
        },
      })
    },
  ],
}
