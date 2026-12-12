import type { CollectionConfig } from 'payload'

export const Attendance: Omit<CollectionConfig, 'hooks'> = {
  slug: 'attendance',
  admin: {
    useAsTitle: 'workDate',
    defaultColumns: ['employee', 'workDate', 'status', 'totalWorkingMinutes'],
    group: 'Work Tracker',
  },
  fields: [
    {
      name: 'employee',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: {
        position: 'sidebar'
      }
    },
    {
      name: 'workDate',
      type: 'date',
      required: true,
      index: true,
      admin: {
        description: 'Local working date in YYYY-MM-DD format.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'present',
      options: [
        { label: 'Present', value: 'present' },
        { label: 'Absent', value: 'absent' },
        { label: 'Half Day', value: 'half-day' },
      ],
    },
    {
      name: 'firstSignIn',
      type: 'date',
    },
    {
      name: 'lastSignOut',
      type: 'date',
    },
    {
      name: 'totalWorkingMinutes',
      type: 'number',
      defaultValue: 0,
      min: 0,
      required: true,
    },
  ],
}
