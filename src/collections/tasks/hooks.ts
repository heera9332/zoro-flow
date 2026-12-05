import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { applyAutoSlug } from '@/hooks/autoSlug'
import { enforceRecordScope } from '@/hooks/enforceRecordScope'
import { logAuditEvent } from '@/services/auditService'
import {
  calculateLoggedHours,
  dispatchTaskNotifications,
  validateTaskPermissionsAndScope,
} from './feature'

export const tasksHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    ({ data, req, operation }) => {
      if (!data) return data

      if (operation === 'create' && req.user?.id && !data.createdBy) {
        data.createdBy = req.user.id
      }

      applyAutoSlug(data, 'title')

      if (data.status === 'completed' && !data.completedAt) {
        data.completedAt = new Date().toISOString()
      } else if (data.status && data.status !== 'completed' && data.completedAt) {
        data.completedAt = null
      }

      if (Array.isArray(data.timeEntries)) {
        data.loggedHours = calculateLoggedHours(data.timeEntries)
      }

      return data
    },
  ],
  beforeChange: [
    enforceRecordScope('tasks.create', 'createdBy', 'team'),
    async ({ data, req, operation, originalDoc }) => {
      if (req.context?.skipScopeEnforcement || !req.user) {
        return data
      }
      await validateTaskPermissionsAndScope({ data, req, operation, originalDoc })
      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation, previousDoc }) => {
      await logAuditEvent({
        req,
        action: `tasks.${operation}`,
        module: 'tasks',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
          status: doc.status,
          priority: doc.priority,
          category: getRelationId(doc.category),
          assignee: getRelationId(doc.assignee),
          project: getRelationId(doc.project),
          team: getRelationId(doc.team),
          createdBy: getRelationId(doc.createdBy),
        },
      })

      if (operation === 'update' && previousDoc) {
        if (previousDoc.status !== doc.status) {
          void logAuditEvent({
            req,
            action: 'tasks.status_change',
            module: 'tasks',
            resourceId: String(doc.id),
            details: {
              title: doc.title,
              oldStatus: previousDoc.status,
              newStatus: doc.status,
            },
          })
        }

        const currentAssigneeId = getRelationId(doc.assignee)
        const prevAssigneeId = getRelationId(previousDoc.assignee)
        if (
          prevAssigneeId !== undefined &&
          String(prevAssigneeId) !== String(currentAssigneeId)
        ) {
          void logAuditEvent({
            req,
            action: 'tasks.assigned',
            module: 'tasks',
            resourceId: String(doc.id),
            details: {
              title: doc.title,
              oldAssignee: prevAssigneeId,
              newAssignee: currentAssigneeId,
            },
          })
        }
      }

      await dispatchTaskNotifications({ doc, req, operation, previousDoc })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'tasks.delete',
        module: 'tasks',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
        },
      })
    },
  ],
}
