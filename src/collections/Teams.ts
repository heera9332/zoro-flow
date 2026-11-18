import type { CollectionConfig } from 'payload'
import { accessFor } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'

export const Teams: CollectionConfig = {
  slug: 'teams',
  admin: {
    useAsTitle: 'name',
    group: 'Organization',
    defaultColumns: ['name', 'slug', 'manager', 'status'],
  },
  access: {
    read: accessFor('teams.view'),
    create: accessFor('teams.create'),
    update: accessFor('teams.update'),
    delete: accessFor('teams.delete'),
  },
  hooks: {
    afterChange: [
      async ({ doc, req, operation }) => {
        void logAuditEvent({
          req,
          action: `teams.${operation}`,
          module: 'teams',
          resourceId: String(doc.id),
          details: {
            name: doc.name,
            slug: doc.slug,
            status: doc.status,
          },
        })
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        void logAuditEvent({
          req,
          action: 'teams.delete',
          module: 'teams',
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
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
      ],
      required: true,
      index: true,
    },
  ],
  timestamps: true,
}
