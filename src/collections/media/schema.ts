import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const mediaSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'media',
  access: {
    read: accessFor('documents.view'),
    create: accessFor('documents.upload'),
    update: accessFor('documents.update'),
    delete: accessFor('documents.delete'),
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      defaultValue: 'Zoro flow',
    },
  ],
  upload: true,
}
