import type { CollectionConfig } from 'payload'
import { accessFor, hasPermission, getRelationId, resolvePermission } from '../access/rbac'
import { defaultLexical, extractMentionsFromLexical } from '../fields/defaultLexical'
import { enforceRecordScope } from '../hooks/enforceRecordScope'
import { logAuditEvent } from '../services/auditService'
import { createNotification, createBulkNotifications } from '../services/notificationService'

export const Tasks: CollectionConfig = {
  slug: 'tasks',
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: ['title', 'status', 'priority', 'assignee', 'project', 'category', 'dueDate'],
  },
  access: {
    read: accessFor('tasks.view', 'tasks'),
    create: async ({ req }) => hasPermission(req, 'tasks.create'),
    update: accessFor('tasks.update', 'tasks'),
    delete: accessFor('tasks.delete', 'tasks'),
  },
  hooks: {
    beforeValidate: [
      ({ data, req, operation }) => {
        if (!data) return data

        // Default createdBy to current authenticated user on creation if not specified
        if (operation === 'create' && req.user?.id && !data.createdBy) {
          data.createdBy = req.user.id
        }

        // Auto-generate slug from title if missing
        if (data.title && !data.slug) {
          data.slug = (data.title as string)
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
        }

        // Automatically maintain completedAt timestamp based on status
        if (data.status === 'completed' && !data.completedAt) {
          data.completedAt = new Date().toISOString()
        } else if (data.status && data.status !== 'completed' && data.completedAt) {
          data.completedAt = null
        }

        // Auto-calculate loggedHours from timeEntries array if timeEntries are present
        if (Array.isArray(data.timeEntries)) {
          const total = data.timeEntries.reduce((sum: number, entry: any) => {
            const h = Number(entry?.hours) || 0
            return sum + h
          }, 0)
          data.loggedHours = Math.round(total * 100) / 100
        }

        return data
      },
    ],
    beforeChange: [
      // Enforce data scope on creation and ownership validation
      enforceRecordScope('tasks.create', 'createdBy', 'team'),
      async ({ data, req, operation, originalDoc }) => {
        if (req.context?.skipScopeEnforcement || !req.user) {
          return data
        }

        // 1. Prevent changing task creator (createdBy) on update
        if (operation === 'update' && originalDoc) {
          if ('createdBy' in data) {
            const originalCreatedBy = getRelationId(originalDoc.createdBy)
            const newCreatedBy = getRelationId(data.createdBy)
            if (
              newCreatedBy !== undefined &&
              originalCreatedBy !== undefined &&
              String(newCreatedBy) !== String(originalCreatedBy)
            ) {
              throw new Error('Task creator cannot be changed')
            }
          }
        }

        // 2. Enforce tasks.assign permission when assigning to someone else or reassigning
        const userId = req.user.id
        if (operation === 'create') {
          const assigneeId = getRelationId(data.assignee)
          // If assignee is set and is NOT the creator themselves, check tasks.assign permission
          if (assigneeId !== undefined && String(assigneeId) !== String(userId)) {
            const canAssign = await hasPermission(req, 'tasks.assign')
            if (!canAssign) {
              throw new Error('You do not have permission to assign tasks to other users')
            }
          }
        } else if (operation === 'update' && originalDoc) {
          const oldAssigneeId = getRelationId(originalDoc.assignee)
          const newAssigneeId = getRelationId(data.assignee)

          const assigneeChanged =
            'assignee' in data && String(newAssigneeId ?? '') !== String(oldAssigneeId ?? '')

          if (assigneeChanged) {
            const canAssign = await hasPermission(req, 'tasks.assign')
            if (!canAssign) {
              throw new Error('You do not have permission to assign or reassign tasks')
            }
          }
        }

        // 3. Enforce tasks.complete permission when completing or un-completing
        if (operation === 'update' && originalDoc) {
          const isCompleting = data.status === 'completed' && originalDoc.status !== 'completed'
          const isReopening =
            originalDoc.status === 'completed' && data.status && data.status !== 'completed'

          if (isCompleting || isReopening) {
            const canComplete = await hasPermission(req, 'tasks.complete')
            if (!canComplete) {
              throw new Error('You do not have permission to change task completion status')
            }
          }
        } else if (operation === 'create' && data.status === 'completed') {
          const canComplete = await hasPermission(req, 'tasks.complete')
          if (!canComplete) {
            throw new Error(
              'You do not have permission to create tasks directly in completed status',
            )
          }
        }

        // 4. Validate team assignment does not violate user scope
        const scope = await resolvePermission(
          req,
          operation === 'create' ? 'tasks.create' : 'tasks.update',
        )
        if (scope === 'team' && data.team) {
          const userDoc = await req.payload.findByID({
            collection: 'users',
            id: userId,
            depth: 0,
            overrideAccess: true,
          })
          const userTeamIds = (userDoc?.teams || [])
            .map(getRelationId)
            .filter((id): id is string | number => id !== undefined && id !== null)
            .map(String)

          const targetTeamId = String(getRelationId(data.team))
          if (!userTeamIds.includes(targetTeamId)) {
            throw new Error('You cannot assign tasks to a team you are not a member of')
          }
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, req, operation, previousDoc }) => {
        // 1. Audit log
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

        // 2. In-App Notifications
        const currentAssignee = getRelationId(doc.assignee)
        const previousAssignee = previousDoc ? getRelationId(previousDoc.assignee) : undefined
        const creatorId = getRelationId(doc.createdBy)
        const actorId = req.user?.id

        // a) Task assigned / reassigned notification
        if (currentAssignee) {
          const isNewAssignment =
            operation === 'create' ||
            (previousAssignee !== undefined && String(previousAssignee) !== String(currentAssignee))

          if (isNewAssignment) {
            await createNotification(
              req.payload,
              {
                recipientId: currentAssignee,
                senderId: actorId,
                type: 'task_assigned',
                title: `You were assigned to task: "${doc.title}"`,
                message: `Status: ${doc.status} | Priority: ${doc.priority}`,
                link: `/admin/collections/tasks/${doc.id}`,
                taskId: doc.id,
                projectId: getRelationId(doc.project),
              },
              req
            )
          }
        }

        // b) Task completed notification (notify task creator if someone else completed it)
        if (
          operation === 'update' &&
          doc.status === 'completed' &&
          previousDoc?.status !== 'completed' &&
          creatorId
        ) {
          await createNotification(
            req.payload,
            {
              recipientId: creatorId,
              senderId: actorId,
              type: 'task_completed',
              title: `Task completed: "${doc.title}"`,
              message: `Task created by you was marked as completed.`,
              link: `/admin/collections/tasks/${doc.id}`,
              taskId: doc.id,
              projectId: getRelationId(doc.project),
            },
            req
          )
        }

        // c) User mentions in task description
        if (doc.description) {
          const mentionedUserIds = extractMentionsFromLexical(doc.description)
          if (mentionedUserIds.length) {
            const notifications = mentionedUserIds.map((userId) => ({
              recipientId: userId,
              senderId: actorId,
              type: 'mention' as const,
              title: `You were mentioned in task: "${doc.title}"`,
              message: `Mentioned in task description.`,
              link: `/admin/collections/tasks/${doc.id}`,
              taskId: doc.id,
              projectId: getRelationId(doc.project),
            }))
            await createBulkNotifications(req.payload, notifications, req)
          }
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
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'description',
      type: 'richText',
      editor: defaultLexical,
      admin: {
        description:
          'Task description with rich text formatting, headings, lists, links, and user mentions',
      },
    },
    {
      name: 'project',
      type: 'relationship',
      relationTo: 'projects',
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'parentTask',
      type: 'relationship',
      relationTo: 'tasks',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Parent task if this is a subtask',
      },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Task category',
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'todo',
      options: [
        { label: 'To Do', value: 'todo' },
        { label: 'In Progress', value: 'in-progress' },
        { label: 'Review', value: 'review' },
        { label: 'Completed', value: 'completed' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'priority',
      type: 'select',
      defaultValue: 'medium',
      options: [
        { label: 'Low', value: 'low' },
        { label: 'Medium', value: 'medium' },
        { label: 'High', value: 'high' },
        { label: 'Urgent', value: 'urgent' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'assignee',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      defaultValue: ({ user }) => user?.id,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'team',
      type: 'relationship',
      relationTo: 'teams',
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      type: 'row',
      admin: {
        position: 'sidebar',
      },
      fields: [
        {
          name: 'startDate',
          type: 'date',
          admin: {
            width: '33%',
          },
        },
        {
          name: 'dueDate',
          type: 'date',
          index: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'completedAt',
          type: 'date',
          admin: {
            width: '33%',
            readOnly: true,
          },
        },
      ],
    },
    {
      type: 'row',
      admin: {
        position: 'sidebar',
      },
      fields: [
        {
          name: 'estimatedHours',
          type: 'number',
          min: 0,
          admin: {
            width: '50%',
            description: 'Estimated hours to complete',
          },
        },
        {
          name: 'loggedHours',
          type: 'number',
          min: 0,
          defaultValue: 0,
          admin: {
            width: '50%',
            description: 'Total hours logged',
          },
        },
      ],
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Position order for Kanban view',
        position: 'sidebar',
      },
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Task tags / labels',
      },
    },
    {
      name: 'attachments',
      type: 'relationship',
      relationTo: 'media',
      hasMany: true,
      admin: {
        description: 'Task file attachments',
      },
    },
    {
      name: 'timeEntries',
      type: 'array',
      admin: {
        description: 'Time entries logged on this task',
      },
      fields: [
        {
          name: 'user',
          type: 'relationship',
          relationTo: 'users',
          required: true,
        },
        {
          name: 'hours',
          type: 'number',
          required: true,
          min: 0.1,
        },
        {
          name: 'date',
          type: 'date',
          required: true,
          defaultValue: () => new Date().toISOString(),
        },
        {
          name: 'note',
          type: 'text',
        },
      ],
    },
  ],
  timestamps: true,
}
