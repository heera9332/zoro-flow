import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const tagsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'tags',
  admin: {
    useAsTitle: 'name',
    group: 'Workspace',
    defaultColumns: ['name', 'slug', 'color', 'applicableTo', 'createdAt'],
  },
  access: {
    read: accessFor('tags.view'),
    create: accessFor('tags.create'),
    update: accessFor('tags.update'),
    delete: accessFor('tags.delete'),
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
        description: 'Tag summary or usage guideline',
      },
    },
    {
      name: 'color',
      type: 'text',
      defaultValue: '#6B7280',
      admin: {
        position: 'sidebar',
        description: 'Hex color badge code (e.g. #10B981)',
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
        description: 'Scope where this tag can be selected',
      },
    },
  ],
  timestamps: true,
}
