import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const categoriesSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'categories',
  admin: {
    useAsTitle: 'name',
    group: 'Workspace',
    defaultColumns: ['name', 'slug', 'color', 'applicableTo', 'createdAt'],
  },
  access: {
    read: accessFor('categories.view'),
    create: accessFor('categories.create'),
    update: accessFor('categories.update'),
    delete: accessFor('categories.delete'),
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'description',
      type: 'text',
      admin: {
        description: 'Brief description of what belongs in this category',
      },
    },
    {
      name: 'color',
      type: 'text',
      defaultValue: '#3B82F6',
      admin: {
        position: 'sidebar',
        description: 'Hex color badge code (e.g. #3B82F6)',
      },
    },
    {
      name: 'applicableTo',
      type: 'select',
      defaultValue: 'all',
      options: [
        { label: 'All (Projects & Tasks)', value: 'all' },
        { label: 'Projects Only', value: 'projects' },
        { label: 'Tasks Only', value: 'tasks' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Scope where this category can be selected',
      },
    },
  ],
  timestamps: true,
}
