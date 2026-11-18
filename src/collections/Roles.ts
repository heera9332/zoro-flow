import type { CollectionConfig } from 'payload'
import { accessFor } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'

export const Roles: CollectionConfig = {
  slug: 'roles',
  admin: {
    useAsTitle: 'name',
    group: 'Access Control',
    defaultColumns: ['name', 'slug', 'status', 'isSystem'],
  },
  access: {
    read: accessFor('roles.view'),
    create: accessFor('roles.create'),
    update: accessFor('roles.update'),
    delete: accessFor('roles.delete'),
  },
  hooks: {
    beforeDelete: [
      async ({ req, id }) => {
        const role = await req.payload.findByID({
          collection: 'roles',
          id,
          overrideAccess: true,
        })
        if (role?.isSystem) {
          throw new Error('System roles cannot be deleted')
        }
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        if (operation === 'update' && originalDoc?.isSystem) {
          if (data.isSystem === false) {
            data.isSystem = true
          }
          if (data.slug && data.slug !== originalDoc.slug) {
            throw new Error('System role slugs cannot be modified')
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, req, operation }) => {
        void logAuditEvent({
          req,
          action: `roles.${operation}`,
          module: 'roles',
          resourceId: String(doc.id),
          details: {
            name: doc.name,
            slug: doc.slug,
            isSystem: doc.isSystem,
          },
        })
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        void logAuditEvent({
          req,
          action: 'roles.delete',
          module: 'roles',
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
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
      },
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
    {
      name: 'rolePermissions',
      type: 'join',
      collection: 'role-permissions',
      on: 'role',
      admin: {
        defaultColumns: ['scope', 'permissions', 'description'],
      },
    },
  ],
  timestamps: true,
}
