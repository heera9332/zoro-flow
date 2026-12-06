import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const permissionsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'permissions',
  admin: {
    useAsTitle: 'name',
    group: 'Access Control',
    defaultColumns: ['name', 'slug', 'module', 'action', 'isSystem'],
  },
  access: {
    read: accessFor('permissions.view'),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'module',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'action',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
      },
    },
  ],
  timestamps: true,
}
