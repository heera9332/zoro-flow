import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const rolePermissionsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'role-permissions',
  admin: {
    useAsTitle: 'description',
    group: 'Access Control',
    defaultColumns: ['role', 'scope', 'permissions', 'description'],
  },
  access: {
    read: accessFor('roles.view'),
    create: accessFor('roles.manage_permissions'),
    update: accessFor('roles.manage_permissions'),
    delete: accessFor('roles.manage_permissions'),
  },
  fields: [
    {
      name: 'role',
      type: 'relationship',
      relationTo: 'roles',
      required: true,
      index: true,
    },
    {
      name: 'scope',
      type: 'select',
      required: true,
      defaultValue: 'own',
      options: [
        { label: 'Own Records', value: 'own' },
        { label: 'Team Records', value: 'team' },
        { label: 'All Records', value: 'all' },
      ],
      index: true,
    },
    {
      name: 'permissions',
      type: 'relationship',
      relationTo: 'permissions',
      hasMany: true,
      required: true,
    },
    {
      name: 'description',
      type: 'text',
      admin: {
        description:
          'Optional note describing this permission grouping (e.g. "Project Manager Team Scoped Permissions")',
      },
    },
  ],
  timestamps: true,
}
