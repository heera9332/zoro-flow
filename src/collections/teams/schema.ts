import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const teamsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'teams',
  admin: {
    useAsTitle: 'name',
    group: 'Organization',
    defaultColumns: ['name', 'slug', 'manager', 'status'],
  },
  access: {
    read: accessFor('teams.view'),
    create: accessFor('teams.create'),
    update: accessFor('teams.update'),
    delete: accessFor('teams.delete'),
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
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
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
  ],
  timestamps: true,
}
