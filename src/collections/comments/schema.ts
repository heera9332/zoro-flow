import type { Access, CollectionConfig } from 'payload'
import { getRelationId, hasAnyPermission, isActiveUser, resolvePermission } from '@/access/rbac'
import { defaultLexical } from '@/fields/defaultLexical'

const COMMENT_READ_PERMISSIONS = ['tasks.view', 'projects.view']
const COMMENT_CREATE_PERMISSIONS = [
  'tasks.view',
  'tasks.create',
  'tasks.update',
  'projects.view',
  'projects.create',
  'projects.update',
]

function commentWriteAccess(action: 'update' | 'delete'): Access {
  return async ({ req, id }) => {
    if (!(await isActiveUser(req))) return false

    const taskAdminScope = await resolvePermission(req, `tasks.${action}`)
    const projectAdminScope = await resolvePermission(req, `projects.${action}`)
    if (taskAdminScope === 'all' || projectAdminScope === 'all') {
      return true
    }

    if (!(await hasAnyPermission(req, COMMENT_READ_PERMISSIONS))) {
      return false
    }

    if (id) {
      const comment = await req.payload.findByID({
        collection: 'comments',
        id,
        depth: 0,
        overrideAccess: true,
      })
      if (comment) {
        const authorId = getRelationId(comment.author)
        return String(authorId) === String(req.user!.id)
      }
    }

    return {
      author: {
        equals: req.user!.id,
      },
    }
  }
}

export const commentsSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'comments',
  admin: {
    useAsTitle: 'id',
    group: 'Workspace',
    defaultColumns: ['author', 'task', 'project', 'parentComment', 'createdAt'],
  },
  access: {
    read: async ({ req }) => hasAnyPermission(req, COMMENT_READ_PERMISSIONS),
    create: async ({ req }) => hasAnyPermission(req, COMMENT_CREATE_PERMISSIONS),
    update: commentWriteAccess('update'),
    delete: commentWriteAccess('delete'),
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
