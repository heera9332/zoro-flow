import type { CollectionConfig, Where } from 'payload'
import {
  noteFolderCreateAccess,
  noteFolderDeleteAccess,
  noteFolderReadAccess,
  noteFolderUpdateAccess,
} from '@/services/notesService'

export const noteFoldersSchema: Omit<CollectionConfig, 'hooks' | 'endpoints'> = {
  slug: 'note-folders',
  labels: {
    singular: 'Note Folder',
    plural: 'Note Folders',
  },
  admin: {
    useAsTitle: 'name',
    group: 'Workspace',
    defaultColumns: ['name', 'parent', 'color', 'owner', 'updatedAt'],
  },
  access: {
    read: noteFolderReadAccess,
    create: noteFolderCreateAccess,
    update: noteFolderUpdateAccess,
    delete: noteFolderDeleteAccess,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'parent',
      label: 'Parent Folder',
      type: 'relationship',
      relationTo: 'note-folders',
      index: true,
      admin: {
        description: 'Optional parent folder for nested folder organization.',
      },
      filterOptions: ({ id, user }) => {
        const filters: Where[] = []
        if (user?.id) {
          filters.push({ owner: { equals: user.id } })
        }
        if (id) {
          filters.push({ id: { not_equals: id } })
        }
        if (filters.length === 0) return true
        return filters.length === 1 ? filters[0] : { and: filters }
      },
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'color',
      type: 'select',
      defaultValue: 'slate',
      options: [
        { label: 'Slate', value: 'slate' },
        { label: 'Blue', value: 'blue' },
        { label: 'Emerald', value: 'emerald' },
        { label: 'Amber', value: 'amber' },
        { label: 'Rose', value: 'rose' },
        { label: 'Violet', value: 'violet' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        update: () => false,
      },
    },
  ],
  timestamps: true,
}
