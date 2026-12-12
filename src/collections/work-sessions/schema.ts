
import type { CollectionConfig } from 'payload'

export const WorkSessions: CollectionConfig = {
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
    },
    {
      name: 'signOutAt',
      type: 'date',
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Completed', value: 'completed' },
      ],
    },
  ],
}
