import type { CollectionConfig } from 'payload'
import { accessFor, getRelationId } from '../access/rbac'

export const RolePermissions: CollectionConfig = {
  slug: 'role-permissions',
  admin: {
    useAsTitle: 'id',
    group: 'Access Control',
    defaultColumns: ['role', 'permission', 'scope'],
  },
  access: {
    read: accessFor('roles.view'),
    create: accessFor('roles.manage_permissions'),
    update: accessFor('roles.manage_permissions'),
    delete: accessFor('roles.manage_permissions'),
  },
  hooks: {
    beforeValidate: [
      async ({ data, req, operation, originalDoc }) => {
        if (!data) return data
        const roleId = getRelationId(data.role ?? originalDoc?.role)
        const permissionId = getRelationId(data.permission ?? originalDoc?.permission)

        if (roleId && permissionId) {
          const existing = await req.payload.find({
            collection: 'role-permissions',
            where: {
              and: [
                { role: { equals: roleId } },
                { permission: { equals: permissionId } },
              ],
            },
            depth: 0,
            limit: 1,
            overrideAccess: true,
          })

          if (existing.docs.length > 0) {
            const isSelf = operation === 'update' && existing.docs[0].id === originalDoc?.id
            if (!isSelf) {
              throw new Error('This role already has an assignment for this permission.')
            }
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'role',
      type: 'relationship',
      relationTo: 'roles',
      required: true,
      index: true,
    },
    {
      name: 'permission',
      type: 'relationship',
      relationTo: 'permissions',
      required: true,
      index: true,
    },
    {
      name: 'scope',
      type: 'select',
      required: true,
      defaultValue: 'own',
      options: [
        { label: 'Own Records', value: 'own' },
        { label: 'Team Records', value: 'team' },
        { label: 'All Records', value: 'all' },
      ],
      index: true,
    },
  ],
  indexes: [
    {
      fields: ['role', 'permission'],
      unique: true,
    },
  ],
  timestamps: true,
}
