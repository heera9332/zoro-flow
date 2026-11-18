import type { CollectionConfig } from 'payload'
import { getRelationId, resolvePermission } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'
import { isAdmin, isSuperAdmin } from '@/access/user'

export const Notifications: CollectionConfig = {
  slug: 'notifications',
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: ['title', 'type', 'recipient', 'read', 'createdAt'],
  },
  access: {
    // Users can only view their own notifications; Super Admin can view all
    read: async ({ req }) => {
      if (!req.user?.id) return false
      if (await isSuperAdmin(req)) return true

      return {
        recipient: {
          equals: req.user.id,
        },
      }
    },
    // Direct API creation is restricted to administrators or internal server hooks
    create: async ({ req }) => {
      if (!req.user?.id) return false
      if (await isSuperAdmin(req)) return true
      const adminScope = await resolvePermission(req, 'settings.update')
      return adminScope === 'all'
    },
    // Users can only update their own notifications; Super Admin can update any
    update: async ({ req }) => {
      if (!req.user?.id) return false
      if (await isSuperAdmin(req)) return true
      return {
        recipient: {
          equals: req.user.id,
        },
      }
    },
    // Users can dismiss/delete their own notifications; Super Admin can delete any
    delete: async ({ req }) => {
      if (!req.user?.id) return false
      if (await isSuperAdmin(req)) return true
      return {
        recipient: {
          equals: req.user.id,
        },
      }
    },
  },
  endpoints: [
    {
      path: '/unread-count',
      method: 'get',
      handler: async (req) => {
        if (!req.user?.id) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const count = await req.payload.count({
          collection: 'notifications',
          where: {
            and: [{ recipient: { equals: req.user.id } }, { read: { equals: false } }],
          },
          overrideAccess: true,
        })

        return Response.json({ unreadCount: count.totalDocs })
      },
    },
    {
      path: '/mark-all-read',
      method: 'post',
      handler: async (req) => {
        if (!req.user?.id) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const now = new Date().toISOString()
        const unreadDocs = await req.payload.find({
          collection: 'notifications',
          where: {
            and: [{ recipient: { equals: req.user.id } }, { read: { equals: false } }],
          },
          depth: 0,
          limit: 500,
          overrideAccess: true,
        })

        for (const doc of unreadDocs.docs) {
          await req.payload.update({
            collection: 'notifications',
            id: doc.id,
            data: {
              read: true,
              readAt: now,
            },
            overrideAccess: true,
          })
        }

        return Response.json({
          success: true,
          updatedCount: unreadDocs.totalDocs,
        })
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, operation, originalDoc }) => {
        if (!data) return data

        // If marking as read and readAt is not provided, populate readAt
        if (data.read === true && !data.readAt) {
          data.readAt = new Date().toISOString()
        } else if (data.read === false) {
          data.readAt = null
        }

        // On update, prevent altering core ownership and origin fields
        if (operation === 'update' && originalDoc) {
          if ('recipient' in data) {
            const oldRecipient = getRelationId(originalDoc.recipient)
            const newRecipient = getRelationId(data.recipient)
            if (newRecipient !== undefined && String(newRecipient) !== String(oldRecipient)) {
              throw new Error('Notification recipient cannot be modified')
            }
          }
          if ('type' in data && data.type !== originalDoc.type) {
            throw new Error('Notification type cannot be modified')
          }
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, req, operation }) => {
        if (operation === 'update') {
          await logAuditEvent({
            req,
            action: 'notifications.update',
            module: 'notifications',
            resourceId: String(doc.id),
            details: {
              read: doc.read,
            },
          })
        }
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await logAuditEvent({
          req,
          action: 'notifications.delete',
          module: 'notifications',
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
      name: 'recipient',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: {
        description: 'Recipient user of the notification',
      },
    },
    {
      name: 'sender',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: {
        description: 'User who triggered the action',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Task Assigned', value: 'task_assigned' },
        { label: 'Mention', value: 'mention' },
        { label: 'Task Completed', value: 'task_completed' },
        { label: 'Comment Reply', value: 'comment_reply' },
        { label: 'Due Date Reminder', value: 'due_date_reminder' },
        { label: 'System Notice', value: 'system' },
      ],
      index: true,
    },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'message',
      type: 'textarea',
    },
    {
      name: 'link',
      type: 'text',
      admin: {
        description: 'Link to resource or view (e.g. /admin/collections/tasks/123)',
      },
    },
    {
      name: 'task',
      type: 'relationship',
      relationTo: 'tasks',
      index: true,
      admin: {
        position: 'sidebar',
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
      name: 'comment',
      type: 'relationship',
      relationTo: 'comments',
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'notification-template-categories',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Category for grouping and filtering notifications',
      },
    },
    {
      name: 'template',
      type: 'relationship',
      relationTo: 'notification-templates',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Template used to format this notification',
      },
    },
    {
      name: 'read',
      type: 'checkbox',
      defaultValue: false,
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'readAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
  ],
  timestamps: true,
}
