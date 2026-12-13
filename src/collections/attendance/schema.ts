import type { CollectionConfig } from 'payload'
import { hasPermission } from '@/access/rbac'
import { employeeScopedAccess } from '@/access/workTracker'

const WORK_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export function isValidWorkDate(value: unknown): value is string {
  if (typeof value !== 'string' || !WORK_DATE_REGEX.test(value)) {
    return false
  }
  const [yearStr, monthStr, dayStr] = value.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export const Attendance: Omit<CollectionConfig, 'hooks'> = {
  slug: 'attendance',
  admin: {
    useAsTitle: 'workDate',
    defaultColumns: ['employee', 'workDate', 'status', 'firstSignIn', 'lastSignOut', 'totalWorkingMinutes'],
    group: 'Work Tracker',
  },
  indexes: [
    {
      unique: true,
      fields: ['employee', 'workDate'],
    },
  ],
  access: {
    read: employeeScopedAccess('attendance.view'),
    create: async ({ req }) => hasPermission(req, 'attendance.create'),
    update: employeeScopedAccess('attendance.update'),
    delete: employeeScopedAccess('attendance.delete'),
  },
  fields: [
    {
      name: 'employee',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'workDate',
      type: 'text',
      required: true,
      index: true,
      validate: (value: unknown) => {
        if (isValidWorkDate(value)) return true
        return 'Work date must be a valid calendar date in YYYY-MM-DD format.'
      },
      admin: {
        description: 'Local working date in YYYY-MM-DD format (Asia/Kolkata).',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'present',
      index: true,
      options: [
        { label: 'Present', value: 'present' },
        { label: 'Absent', value: 'absent' },
        { label: 'Half Day', value: 'half-day' },
      ],
    },
    {
      name: 'firstSignIn',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'lastSignOut',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'totalWorkingMinutes',
      type: 'number',
      defaultValue: 0,
      min: 0,
      required: true,
    },
  ],
  timestamps: true,
}
