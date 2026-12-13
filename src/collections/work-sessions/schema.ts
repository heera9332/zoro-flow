import type { CollectionConfig } from 'payload'
import { hasPermission } from '@/access/rbac'
import { employeeScopedAccess } from '@/access/workTracker'

export const WorkSessions: Omit<CollectionConfig, 'hooks'> = {
  slug: 'work-sessions',
  admin: {
    useAsTitle: 'signInAt',
    defaultColumns: [
      'employee',
      'attendance',
      'signInAt',
      'signOutAt',
      'status',
    ],
    group: 'Work Tracker',
  },
  access: {
    read: employeeScopedAccess('work-sessions.view'),
    create: async ({ req }) => hasPermission(req, 'work-sessions.create'),
    update: employeeScopedAccess('work-sessions.update'),
    delete: employeeScopedAccess('work-sessions.delete'),
  },
  fields: [
    {
      name: 'employee',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'attendance',
      type: 'relationship',
      relationTo: 'attendance',
      required: true,
      index: true,
    },
    {
      name: 'signInAt',
      type: 'date',
      required: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'signOutAt',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      index: true,
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Completed', value: 'completed' },
      ],
    },
  ],
  timestamps: true,
}
