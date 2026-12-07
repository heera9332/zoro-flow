import type { CollectionConfig } from 'payload'
import { accessFor, hasPermission } from '@/access/rbac'
import { defaultLexical } from '@/fields/defaultLexical'

export const tasksSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'tasks',
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: [
      'title',
      'type',
      'status',
      'priority',
      'assignee',
      'reportedTo',
      'project',
      'category',
      'dueDate',
    ],
    components: {
      views: {
        list: {
          Component: '@/collections/tasks/components/TasksListView#TasksListView',
        },
      },
    },
  },
  indexes: [
    {
      unique: true,
      fields: ['recurrence.taskSeries', 'recurrence.occurrenceKey'],
    },
  ],
  access: {
    read: accessFor('tasks.view', 'tasks'),
    create: async ({ req }) => hasPermission(req, 'tasks.create'),
    update: accessFor('tasks.update', 'tasks'),
    delete: accessFor('tasks.delete', 'tasks'),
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
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Auto-generated from title if left blank.',
      },
    },
    {
      name: 'description',
      type: 'richText',
      editor: defaultLexical({ minHeight: 200 }),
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
      type: 'relationship',
      relationTo: 'task-statuses',
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'type',
      label: 'Task Type',
      type: 'select',
      defaultValue: 'task',
      options: [
        { label: 'Task', value: 'task' },
        { label: 'Bug', value: 'bug' },
        { label: 'Feature', value: 'feature' },
      ],
      validate: (value: unknown) => {
        if (value === 'task' || value === 'bug' || value === 'feature') {
          return true
        }
        return 'Task type must be task, bug, or feature'
      },
      index: true,
      admin: {
        position: 'sidebar',
        isClearable: false,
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
      name: 'reportedTo',
      label: 'Reported To',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'User this task is reported to',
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
            date: {
              pickerAppearance: 'dayAndTime',
            },
          },
        },
        {
          name: 'dueDate',
          type: 'date',
          index: true,
          admin: {
            width: '33%',
            date: {
              pickerAppearance: 'dayAndTime',
            },
          },
        },
        {
          name: 'completedAt',
          type: 'date',
          admin: {
            width: '33%',
            readOnly: true,
            date: {
              pickerAppearance: 'dayAndTime',
            },
          },
        },
      ],
    },
    {
      name: 'recurrenceEditor',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/collections/tasks/components/TaskRecurrenceField#TaskRecurrenceField',
        },
      },
    },
    {
      name: 'recurrence',
      type: 'group',
      admin: {
        position: 'sidebar',
        description: 'Recurring task metadata',
      },
      fields: [
        {
          name: 'taskSeries',
          type: 'relationship',
          relationTo: 'task-series',
          index: true,
        },
        {
          name: 'occurrenceDate',
          type: 'date',
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.taskSeries),
            date: {
              pickerAppearance: 'dayAndTime',
            },
          },
        },
        {
          name: 'occurrenceKey',
          type: 'text',
          index: true,
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.taskSeries),
          },
        },
        {
          name: 'sequence',
          type: 'number',
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.taskSeries),
          },
        },
        {
          name: 'isGenerated',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.taskSeries),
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
      name: 'commentsThread',
      type: 'ui',
      admin: {
        components: {
          Field: '@/collections/tasks/components/TaskCommentsSection#TaskCommentsSection',
        },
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
          admin: {
            date: {
              pickerAppearance: 'dayAndTime',
            },
          },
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
