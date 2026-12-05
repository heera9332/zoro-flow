import type { CollectionConfig } from 'payload'
import { defaultLexical } from '@/fields/defaultLexical'
import {
  noteCreateAccess,
  noteDeleteAccess,
  noteReadAccess,
  noteUpdateAccess,
} from '@/services/notesService'

export const notesSchema: Omit<CollectionConfig, 'hooks' | 'endpoints'> = {
  slug: 'notes',
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: ['title', 'folder', 'visibility', 'owner', 'pinned', 'updatedAt'],
    components: {
      views: {
        list: {
          Component: '@/collections/notes/components/NotesListView#NotesListView',
        },
      },
    },
  },
  access: {
    read: noteReadAccess,
    create: noteCreateAccess,
    update: noteUpdateAccess,
    delete: noteDeleteAccess,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'content',
      type: 'richText',
      editor: defaultLexical({ minHeight: 260 }),
    },
    {
      name: 'folder',
      type: 'relationship',
      relationTo: 'note-folders',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Optional folder (supports nested folders).',
      },
      filterOptions: ({ user }) => {
        if (!user?.id) return true
        return {
          owner: {
            equals: user.id,
          },
        }
      },
    },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'private',
      options: [
        { label: 'Private (Only Me)', value: 'private' },
        { label: 'Shared with Platform Members', value: 'shared' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Notes are private by default. Switch to Shared to collaborate with selected platform members.',
      },
    },
    {
      name: 'sharedWith',
      label: 'Shared With (View)',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      index: true,
      admin: {
        position: 'sidebar',
        condition: (data) => data?.visibility === 'shared',
        description: 'Platform members who can view this note.',
      },
    },
    {
      name: 'sharedWithEdit',
      label: 'Shared With (Can Edit)',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      index: true,
      admin: {
        position: 'sidebar',
        condition: (data) => data?.visibility === 'shared',
        description: 'Optional subset of shared members who can also edit title and content.',
      },
    },
    {
      name: 'pinned',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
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
