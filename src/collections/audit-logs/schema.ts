import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const auditLogsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'audit-logs',
  admin: {
    useAsTitle: 'action',
    group: 'System',
    defaultColumns: ['action', 'module', 'user', 'timestamp'],
  },
  access: {
    read: accessFor('settings.view'),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'action',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'module',
      type: 'text',
      index: true,
    },
    {
      name: 'resourceId',
      type: 'text',
      index: true,
    },
    {
      name: 'details',
      type: 'json',
    },
    {
      name: 'ipAddress',
      type: 'text',
    },
    {
      name: 'timestamp',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      index: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
  ],
  timestamps: true,
}
