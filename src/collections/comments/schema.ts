import type { CollectionConfig } from 'payload'
import { getRelationId, resolvePermission } from '@/access/rbac'
import { defaultLexical } from '@/fields/defaultLexical'

export const commentsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'comments',
  admin: {
    useAsTitle: 'id',
    group: 'Workspace',
    defaultColumns: ['author', 'task', 'project', 'parentComment', 'createdAt'],
  },
  access: {
    read: ({ req }) => Boolean(req.user?.id),
    create: ({ req }) => Boolean(req.user?.id),
    update: async ({ req, id }) => {
      if (!req.user?.id) return false

      const adminScope = await resolvePermission(req, 'tasks.update')
      if (adminScope === 'all') return true

      if (id) {
        const comment = await req.payload.findByID({
          collection: 'comments',
          id,
          depth: 0,
          overrideAccess: true,
        })
        if (comment) {
          const authorId = getRelationId(comment.author)
          return String(authorId) === String(req.user.id)
        }
      }

      return {
        author: {
          equals: req.user.id,
        },
      }
    },
    delete: async ({ req, id }) => {
      if (!req.user?.id) return false

      const adminScope = await resolvePermission(req, 'tasks.delete')
      if (adminScope === 'all') return true

      if (id) {
        const comment = await req.payload.findByID({
          collection: 'comments',
          id,
          depth: 0,
          overrideAccess: true,
        })
        if (comment) {
          const authorId = getRelationId(comment.author)
          return String(authorId) === String(req.user.id)
        }
      }

      return {
        author: {
          equals: req.user.id,
        },
      }
    },
  },
  fields: [
    {
      name: 'content',
      type: 'richText',
      editor: defaultLexical,
      required: true,
      admin: {
        description: 'Comment content with rich text formatting',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      defaultValue: ({ user }) => user?.id,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'task',
      type: 'relationship',
      relationTo: 'tasks',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Associated task',
      },
    },
    {
      name: 'project',
      type: 'relationship',
      relationTo: 'projects',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Associated project',
      },
    },
    {
      name: 'parentComment',
      type: 'relationship',
      relationTo: 'comments',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Parent comment for threaded replies',
      },
    },
    {
      name: 'mentions',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Users mentioned in this comment',
      },
    },
    {
      name: 'isEdited',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Whether this comment was modified after creation',
      },
    },
  ],
  timestamps: true,
}
