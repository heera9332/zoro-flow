import type { CollectionConfig } from 'payload'
import { accessFor, hasPermission } from '@/access/rbac'

export const taskSeriesSchema: Omit<CollectionConfig, 'hooks' | 'endpoints'> = {
  slug: 'task-series',
  typescript: {
    interface: 'TaskSeries',
  },
  labels: {
    singular: 'Task Series',
    plural: 'Task Series',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: ['title', 'repeatType', 'isActive', 'nextOccurrenceDate', 'team'],
  },
  access: {
    read: accessFor('tasks.view', 'task-series'),
    create: async ({ req }) => hasPermission(req, 'tasks.create'),
    update: accessFor('tasks.update', 'task-series'),
    delete: accessFor('tasks.delete', 'task-series'),
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'sourceTask',
      type: 'relationship',
      relationTo: 'tasks',
      required: true,
      index: true,
      admin: {
        description: 'Original task used as the template for future occurrences.',
      },
    },
    {
      name: 'repeatType',
      type: 'select',
      required: true,
      index: true,
      defaultValue: 'scheduled',
      options: [
        { label: 'Scheduled', value: 'scheduled' },
        { label: 'After Completion', value: 'after-completion' },
      ],
    },
    {
      name: 'recurrenceRule',
      type: 'text',
      admin: {
        description: 'iCalendar RRULE (e.g. FREQ=WEEKLY;INTERVAL=1;BYDAY=MO), used for scheduled repetition.',
        condition: (_, siblingData) => siblingData?.repeatType === 'scheduled',
      },
    },
    {
      name: 'timezone',
      type: 'text',
      defaultValue: 'Asia/Kolkata',
      required: true,
    },
    {
      name: 'startDate',
      type: 'date',
      required: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'endType',
      type: 'select',
      defaultValue: 'never',
      options: [
        { label: 'Never', value: 'never' },
        { label: 'On date', value: 'date' },
        { label: 'After occurrences', value: 'count' },
      ],
    },
    {
      name: 'endDate',
      type: 'date',
      admin: {
        condition: (_, siblingData) => siblingData?.endType === 'date',
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'occurrenceLimit',
      type: 'number',
      min: 1,
      admin: {
        condition: (_, siblingData) => siblingData?.endType === 'count',
      },
    },
    {
      name: 'startDateShiftDays',
      type: 'number',
      defaultValue: 30,
      min: 0,
      admin: {
        condition: (_, siblingData) => siblingData?.repeatType === 'after-completion',
      },
    },
    {
      name: 'dueDateShiftDays',
      type: 'number',
      defaultValue: 30,
      min: 0,
      admin: {
        condition: (_, siblingData) => siblingData?.repeatType === 'after-completion',
      },
    },
    {
      name: 'seriesActions',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/collections/task-series/components/TaskSeriesActions#TaskSeriesActions',
        },
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'generatedCount',
      type: 'number',
      defaultValue: 1,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'lastGeneratedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'nextOccurrenceDate',
      type: 'date',
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'team',
      type: 'relationship',
      relationTo: 'teams',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Team scope inherited from the source task.',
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
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
  ],
  timestamps: true,
}
