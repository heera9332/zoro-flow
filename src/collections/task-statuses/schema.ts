import type { CollectionConfig } from 'payload'
import { accessFor, hasPermission } from '@/access/rbac'

export const taskStatusesSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'task-statuses',
  labels: {
    singular: 'Task Status',
    plural: 'Task Statuses',
  },
  admin: {
    useAsTitle: 'name',
    group: 'Workspace',
    defaultColumns: ['name', 'slug', 'order', 'isVisible', 'color', 'isSystem', 'updatedAt'],
  },
  defaultSort: 'order',
  access: {
    read: accessFor('tasks.view'),
    create: async ({ req }) =>
      (await hasPermission(req, 'tasks.create')) || (await hasPermission(req, 'tasks.update')),
    update: accessFor('tasks.update'),
    delete: accessFor('tasks.delete'),
  },
  fields: [
    {
      name: 'name',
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
      name: 'order',
      type: 'number',
      required: true,
      defaultValue: 0,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Display order for Kanban columns',
      },
    },
    {
      name: 'isVisible',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'Whether this status column is shown on the Kanban board',
      },
    },
    {
      name: 'color',
      type: 'text',
      defaultValue: '#64748B',
      admin: {
        position: 'sidebar',
        description: 'Hex color for column indicator dot (e.g. #22C55E)',
      },
    },
    {
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'System statuses cannot be deleted or have their slug changed',
      },
    },
  ],
  timestamps: true,
}
