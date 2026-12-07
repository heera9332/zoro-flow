import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { enforceRecordScope } from '@/hooks/enforceRecordScope'
import { logAuditEvent } from '@/services/auditService'
import {
  calculateScheduledOccurrences,
  isValidTimezone,
  parseRRule,
  TaskSeriesError,
} from '@/services/taskSeriesService'

export const taskSeriesHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeValidate: [
    async ({ data, req, operation }) => {
      if (!data) return data

      if (operation === 'create') {
        if (req.user?.id && !data.createdBy) {
          data.createdBy = req.user.id
        }

        const sourceTaskId = getRelationId(data.sourceTask)
        if (sourceTaskId !== undefined) {
          const sourceTask = await req.payload
            .findByID({
              collection: 'tasks',
              id: sourceTaskId,
              depth: 0,
              overrideAccess: true,
              req,
            })
            .catch(() => null)

          if (sourceTask) {
            if (!data.team && sourceTask.team) {
              data.team = getRelationId(sourceTask.team)
            }
            if (!data.assignee && sourceTask.assignee) {
              data.assignee = getRelationId(sourceTask.assignee)
            }
            if (!data.reportedTo && sourceTask.reportedTo) {
              data.reportedTo = getRelationId(sourceTask.reportedTo)
            }
            if (!data.createdBy && sourceTask.createdBy) {
              data.createdBy = getRelationId(sourceTask.createdBy)
            }
          }
        }
      }

      return data
    },
  ],
  beforeChange: [
    enforceRecordScope('tasks.create', 'createdBy', 'team'),
    async ({ data, req, operation, originalDoc }) => {
      if (req.context?.skipTaskSeriesHookValidation) {
        return data
      }

      const sourceTaskId = getRelationId(data.sourceTask ?? originalDoc?.sourceTask)
      if (!sourceTaskId) {
        throw new TaskSeriesError('source_task_required', 'sourceTask is required.', 400)
      }

      const sourceTask = await req.payload
        .findByID({
          collection: 'tasks',
          id: sourceTaskId,
          depth: 0,
          overrideAccess: !req.user,
          user: req.user ?? undefined,
          req,
        })
        .catch(() => null)

      if (!sourceTask) {
        throw new TaskSeriesError('task_not_found', 'Source task not found or not accessible.', 404)
      }

      if (getRelationId(sourceTask.parentTask) !== undefined) {
        throw new TaskSeriesError(
          'subtask_not_supported',
          'Subtasks cannot be used as the source task of a TaskSeries.',
          400,
        )
      }

      const timezone = String(data.timezone ?? originalDoc?.timezone ?? 'Asia/Kolkata')
      if (!isValidTimezone(timezone)) {
        throw new TaskSeriesError('invalid_timezone', `Invalid timezone "${timezone}".`, 400)
      }

      const repeatType = data.repeatType ?? originalDoc?.repeatType ?? 'scheduled'
      const endType = data.endType ?? originalDoc?.endType ?? 'never'
      const endDate = data.endDate ?? originalDoc?.endDate
      const occurrenceLimit = data.occurrenceLimit ?? originalDoc?.occurrenceLimit
      const startDate = data.startDate ?? originalDoc?.startDate

      if (endType === 'date' && !endDate) {
        throw new TaskSeriesError('end_date_required', 'endDate is required when endType is "date".', 400)
      }
      if (endType === 'count' && (!occurrenceLimit || Number(occurrenceLimit) < 1)) {
        throw new TaskSeriesError(
          'occurrence_limit_required',
          'occurrenceLimit must be at least 1 when endType is "count".',
          400,
        )
      }

      if (repeatType === 'scheduled') {
        const rule = String(data.recurrenceRule ?? originalDoc?.recurrenceRule ?? '')
        parseRRule(rule)

        const isActive = data.isActive ?? originalDoc?.isActive ?? true
        if (isActive && startDate) {
          const upcoming = calculateScheduledOccurrences({
            startDate,
            recurrenceRule: rule,
            timezone,
            afterDate: startDate,
            endType,
            endDate,
            occurrenceLimit,
            maxResults: 1,
          })
          if (operation === 'create' || 'recurrenceRule' in data || 'startDate' in data || 'endType' in data || 'endDate' in data || 'occurrenceLimit' in data || 'timezone' in data) {
            data.nextOccurrenceDate = upcoming[0]?.toISOString() ?? null
          }
        }
      } else {
        data.nextOccurrenceDate = null
      }

      if (operation === 'update' && originalDoc) {
        data.createdBy = originalDoc.createdBy
      }

      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      void logAuditEvent({
        req,
        action: `task-series.${operation}`,
        module: 'task-series',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
          repeatType: doc.repeatType,
          isActive: doc.isActive,
          sourceTaskId: getRelationId(doc.sourceTask) ?? null,
        },
      })
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'task-series.delete',
        module: 'task-series',
        resourceId: String(doc.id),
        details: {
          title: doc.title,
        },
      })
    },
  ],
}
