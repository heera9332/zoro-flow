import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const rolesSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'roles',
  admin: {
    useAsTitle: 'name',
    group: 'Access Control',
    defaultColumns: ['name', 'slug', 'status', 'isSystem'],
  },
  access: {
    read: accessFor('roles.view'),
    create: accessFor('roles.create'),
    update: accessFor('roles.update'),
    delete: accessFor('roles.delete'),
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
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
      ],
      required: true,
      index: true,
    },
    {
      name: 'rolePermissions',
      type: 'join',
      collection: 'role-permissions',
      on: 'role',
      admin: {
        defaultColumns: ['scope', 'permissions', 'description'],
      },
    },
  ],
  timestamps: true,
}
