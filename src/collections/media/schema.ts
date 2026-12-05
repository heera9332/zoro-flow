import type { CollectionConfig } from 'payload'

export const mediaSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'media',
  access: {
    read: () => true,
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
