import type { CollectionConfig } from 'payload'
import { accessFor } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'

export const Tags: CollectionConfig = {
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
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data
        if (data.name && !data.slug) {
          data.slug = (data.name as string)
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, req, operation }) => {
        void logAuditEvent({
          req,
          action: `tags.${operation}`,
          module: 'tags',
          resourceId: String(doc.id),
          details: {
            name: doc.name,
            slug: doc.slug,
            applicableTo: doc.applicableTo,
          },
        })
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        void logAuditEvent({
          req,
          action: 'tags.delete',
          module: 'tags',
          resourceId: String(doc.id),
          details: {
            name: doc.name,
            slug: doc.slug,
          },
        })
      },
    ],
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
