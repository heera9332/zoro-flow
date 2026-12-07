import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { applyAutoSlug, slugifyValue } from '@/hooks/autoSlug'
import { enforceRecordScope } from '@/hooks/enforceRecordScope'
import { logAuditEvent } from '@/services/auditService'
import { handleTaskCompletedRecurrence } from '@/services/taskSeriesService'
import {
  calculateLoggedHours,
  dispatchTaskNotifications,
  resolveTaskStatusInfo,
  validateTaskPermissionsAndScope,
} from './feature'

export const tasksHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    async ({ data, req, operation, originalDoc }) => {
      if (!data) return data

      if (operation === 'create' && req.user?.id && !data.createdBy) {
        data.createdBy = req.user.id
      }

      if (operation === 'create' && (data.type === undefined || data.type === null || data.type === '')) {
        data.type = 'task'
      }

      if (operation === 'create') {
        const rawSlug = typeof data.slug === 'string' ? data.slug.trim() : ''
        if (!rawSlug) {
          const titleStr = typeof data.title === 'string' ? data.title : ''
          const baseSlug = slugifyValue(titleStr) || 'task'
          let candidate = baseSlug
          let suffix = 2

          while (suffix <= 50) {
            const existing = await req.payload.find({
              collection: 'tasks',
              where: { slug: { equals: candidate } },
              depth: 0,
              limit: 1,
              overrideAccess: true,
              req,
            })
            if (existing.totalDocs === 0) {
              break
            }
            candidate = `${baseSlug}-${suffix}`
            suffix += 1
          }

          if (suffix > 50) {
            candidate = `${baseSlug}-${Date.now().toString(36)}`
          }

          data.slug = candidate
        }
      } else {
        applyAutoSlug(data, 'title')
      }

      // Default to 'todo' status on create and normalize slug string -> relationship ID
      const statusInput =
        operation === 'create' && (data.status === undefined || data.status === null || data.status === '')
          ? 'todo'
          : data.status

      const resolvedStatus =
        statusInput !== undefined && statusInput !== null && statusInput !== ''
          ? await resolveTaskStatusInfo(req.payload, statusInput)
          : null

      if (resolvedStatus) {
        data.status = resolvedStatus.id
      }

      const effectiveStatusSlug =
        resolvedStatus?.slug ??
        (originalDoc?.status
          ? (await resolveTaskStatusInfo(req.payload, originalDoc.status))?.slug
          : undefined)

      if (effectiveStatusSlug === 'completed' && !data.completedAt && !originalDoc?.completedAt) {
        data.completedAt = new Date().toISOString()
      } else if (
        effectiveStatusSlug &&
        effectiveStatusSlug !== 'completed' &&
        (data.completedAt || originalDoc?.completedAt)
      ) {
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
      const currentStatusInfo = await resolveTaskStatusInfo(req.payload, doc.status)
      const prevStatusInfo = previousDoc
        ? await resolveTaskStatusInfo(req.payload, previousDoc.status)
        : null

      await logAuditEvent({
        req,
        action: `tasks.${operation}`,
        module: 'tasks',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
          status: currentStatusInfo?.slug ?? getRelationId(doc.status),
          type: doc.type,
          priority: doc.priority,
          category: getRelationId(doc.category),
          assignee: getRelationId(doc.assignee),
          reportedTo: getRelationId(doc.reportedTo),
          project: getRelationId(doc.project),
          team: getRelationId(doc.team),
          createdBy: getRelationId(doc.createdBy),
        },
      })

      if (operation === 'update' && previousDoc) {
        if (String(prevStatusInfo?.id ?? '') !== String(currentStatusInfo?.id ?? '')) {
          void logAuditEvent({
            req,
            action: 'tasks.status_change',
            module: 'tasks',
            resourceId: String(doc.id),
            details: {
              title: doc.title,
              oldStatus: prevStatusInfo?.slug ?? getRelationId(previousDoc.status),
              newStatus: currentStatusInfo?.slug ?? getRelationId(doc.status),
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

      if (
        operation === 'update' &&
        currentStatusInfo?.slug === 'completed' &&
        prevStatusInfo?.slug !== 'completed' &&
        getRelationId(doc.recurrence?.taskSeries)
      ) {
        await handleTaskCompletedRecurrence({
          payload: req.payload,
          req,
          completedTask: doc,
        })
      }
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
