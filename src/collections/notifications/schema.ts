import type { CollectionConfig } from 'payload'
import { isActiveUser, resolvePermission } from '@/access/rbac'

export const notificationsSchema: Omit<CollectionConfig, 'hooks' | 'endpoints'> = {
  slug: 'notifications',
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: ['title', 'type', 'recipient', 'read', 'createdAt'],
  },
  access: {
    read: async ({ req }) => {
      if (!(await isActiveUser(req))) return false
      const viewScope = await resolvePermission(req, 'settings.view')
      const manageScope = await resolvePermission(req, 'settings.update')
      if (viewScope === 'all' || manageScope === 'all') return true

      return {
        recipient: {
          equals: req.user!.id,
        },
      }
    },
    create: async ({ req }) => {
      const manageScope = await resolvePermission(req, 'settings.update')
      return manageScope === 'all'
    },
    update: async ({ req }) => {
      if (!(await isActiveUser(req))) return false
      const manageScope = await resolvePermission(req, 'settings.update')
      if (manageScope === 'all') return true

      return {
        recipient: {
          equals: req.user!.id,
        },
      }
    },
    delete: async ({ req }) => {
      if (!(await isActiveUser(req))) return false
      const manageScope = await resolvePermission(req, 'settings.update')
      if (manageScope === 'all') return true

      return {
        recipient: {
          equals: req.user!.id,
        },
      }
    },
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
        { label: 'Task Status Changed', value: 'task_status_changed' },
        { label: 'Mention', value: 'mention' },
        { label: 'Task Completed', value: 'task_completed' },
        { label: 'Comment Reply', value: 'comment_reply' },
        { label: 'Due Date Reminder', value: 'due_date_reminder' },
        { label: 'Project Invitation', value: 'project_invitation' },
        { label: 'Project Updated', value: 'project_updated' },
        { label: 'Team Membership', value: 'team_membership' },
        { label: 'Team Updated', value: 'team_updated' },
        { label: 'New Joinee', value: 'new_joinee' },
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
      name: 'team',
      type: 'relationship',
      relationTo: 'teams',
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
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
  ],
  timestamps: true,
}
