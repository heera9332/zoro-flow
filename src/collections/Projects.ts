import type { CollectionConfig } from 'payload'
import { accessFor, hasPermission, getRelationId } from '../access/rbac'
import { enforceRecordScope } from '../hooks/enforceRecordScope'
import { logAuditEvent } from '../services/auditService'
import { defaultLexical } from '@/fields/defaultLexical'

export const Projects: CollectionConfig = {
  slug: 'projects',
  admin: {
    useAsTitle: 'title',
    group: 'Workspace',
    defaultColumns: ['title', 'category', 'status', 'priority', 'owner', 'team', 'targetEndDate'],
  },
  access: {
    read: accessFor('projects.view', 'projects'),
    create: async ({ req }) => hasPermission(req, 'projects.create'),
    update: accessFor('projects.update', 'projects'),
    delete: accessFor('projects.delete', 'projects'),
  },
  hooks: {
    beforeValidate: [
      ({ data, req, operation }) => {
        if (!data) return data
        // Default owner to current authenticated user on creation if not specified
        if (operation === 'create' && req.user?.id && !data.owner) {
          data.owner = req.user.id
        }
        // Auto-generate slug from title if missing
        if (data.title && !data.slug) {
          data.slug = (data.title as string)
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
        }
        return data
      },
    ],
    beforeChange: [
      // Enforce data scope on creation and ownership validation
      enforceRecordScope('projects.create', 'owner', 'team'),
      async ({ data, req, operation, originalDoc }) => {
        if (req.context?.skipScopeEnforcement || !req.user) {
          return data
        }

        // Enforce projects.assign permission for reassigning owner or members on update
        if (operation === 'update' && originalDoc) {
          const ownerChanged =
            'owner' in data &&
            getRelationId(data.owner) !== undefined &&
            String(getRelationId(data.owner)) !== String(getRelationId(originalDoc.owner))

          const membersChanged =
            'members' in data &&
            JSON.stringify(data.members ?? []) !== JSON.stringify(originalDoc.members ?? [])

          if (ownerChanged || membersChanged) {
            const canAssign = await hasPermission(req, 'projects.assign')
            if (!canAssign) {
              throw new Error('You do not have permission to assign or reassign projects')
            }
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, req, operation }) => {
        await logAuditEvent({
          req,
          action: `projects.${operation}`,
          module: 'projects',
          resourceId: String(doc.id),
          details: {
            title: doc.title,
            status: doc.status,
            category: getRelationId(doc.category),
            owner: getRelationId(doc.owner),
            team: getRelationId(doc.team),
          },
        })
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await logAuditEvent({
          req,
          action: 'projects.delete',
          module: 'projects',
          resourceId: String(doc.id),
          details: {
            title: doc.title,
          },
        })
      },
    ],
  },
  fields: [
    {
      name: 'title',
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
      type: 'richText',
      editor: defaultLexical,
      admin: {
        description:
          'Project description with rich text formatting, headings, lists, links, and user mentions',
      },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Primary project category',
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
      },
    },
    {
      name: 'team',
      type: 'relationship',
      relationTo: 'teams',
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'members',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'planning',
      options: [
        { label: 'Planning', value: 'planning' },
        { label: 'In Progress', value: 'in-progress' },
        { label: 'On Hold', value: 'on-hold' },
        { label: 'Review', value: 'review' },
        { label: 'Completed', value: 'completed' },
        { label: 'Archived', value: 'archived' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'priority',
      type: 'select',
      defaultValue: 'medium',
      options: [
        { label: 'Low', value: 'low' },
        { label: 'Medium', value: 'medium' },
        { label: 'High', value: 'high' },
        { label: 'Urgent', value: 'urgent' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      type: 'row',
      admin: {
        position: 'sidebar',
      },
      fields: [
        {
          name: 'startDate',
          type: 'date',
          admin: {
            width: '33%',
          },
        },
        {
          name: 'targetEndDate',
          type: 'date',
          admin: {
            width: '33%',
          },
        },
        {
          name: 'actualEndDate',
          type: 'date',
          admin: {
            width: '33%',
          },
        },
      ],
    },
    {
      type: 'row',
      admin: {
        position: 'sidebar',
      },
      fields: [
        {
          name: 'budget',
          type: 'number',
          admin: {
            width: '50%',
            description: 'Estimated project budget',
          },
        },
        {
          name: 'progress',
          type: 'number',
          min: 0,
          max: 100,
          defaultValue: 0,
          admin: {
            width: '50%',
            description: 'Completion percentage (0-100%)',
          },
        },
      ],
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Project tags / labels',
      },
    },
  ],
  timestamps: true,
}
