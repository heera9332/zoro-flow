import type { CollectionConfig, Where } from 'payload'
import { accessFor, hasPermission } from '../access/rbac'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'displayName', 'status', 'roles', 'createdAt'],
  },
  endpoints: [
    {
      path: '/mention-search',
      method: 'get',
      handler: async (req) => {
        if (!req.user) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const query = (
          req.searchParams?.get('query') ||
          (typeof req.query?.query === 'string' ? req.query.query : '') ||
          ''
        ).trim()

        const where: Where = {
          status: { equals: 'active' },
        }

        if (query) {
          where.or = [
            { displayName: { contains: query } },
            { email: { contains: query } },
          ]
        }

        const results = await req.payload.find({
          collection: 'users',
          where,
          depth: 0,
          limit: 20,
          overrideAccess: true,
        })

        const users = results.docs.map((u) => ({
          id: u.id,
          displayName: u.displayName || '',
          email: u.email,
        }))

        return Response.json({ docs: users, users })
      },
    },
  ],
  access: {
    read: accessFor('employees.view', undefined, true),
    create: async ({ req }) => {
      // Allow bootstrap if no users exist
      const count = await req.payload.count({
        collection: 'users',
        overrideAccess: true,
      })
      if (count.totalDocs === 0) return true
      return hasPermission(req, 'employees.create')
    },
    update: async ({ req, id }) => {
      if (!req.user?.id) return false
      // Allow updating own profile
      if (id && String(id) === String(req.user.id)) return true
      return hasPermission(req, 'employees.update')
    },
    delete: accessFor('employees.delete'),
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        // Prevent privilege escalation: self-modification of roles, teams, status
        if (operation === 'update' && req.user && originalDoc) {
          const isSelf = String(req.user.id) === String(originalDoc.id)
          const canManageRoles = await hasPermission(req, 'roles.manage_permissions')

          if (isSelf && !canManageRoles) {
            // Revert any unauthorized self-assignment
            if ('roles' in data) {
              data.roles = originalDoc.roles
            }
            if ('teams' in data) {
              data.teams = originalDoc.teams
            }
            if ('status' in data) {
              data.status = originalDoc.status
            }
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'displayName',
      label: 'Display Name',
      type: 'text',
    },
    {
      name: 'roles',
      type: 'relationship',
      relationTo: 'roles',
      hasMany: true,
      required: true,
      admin: {
        position: 'sidebar',
      },
      access: {
        update: async ({ req }) => hasPermission(req, 'roles.manage_permissions'),
      },
    },
    {
      name: 'teams',
      type: 'relationship',
      relationTo: 'teams',
      hasMany: true,
      admin: {
        position: 'sidebar',
      },
      access: {
        update: async ({ req }) => hasPermission(req, 'roles.manage_permissions'),
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
        { label: 'Suspended', value: 'suspended' },
      ],
      required: true,
      admin: {
        position: 'sidebar',
      },
      access: {
        update: async ({ req }) => hasPermission(req, 'roles.manage_permissions'),
      },
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
      },
    },
    {
      type: 'group',
      name: 'profile',
      fields: [
        { name: 'firstName', type: 'text' },
        { name: 'lastName', type: 'text' },
        {
          name: 'avatar',
          type: 'upload',
          relationTo: 'media',
        },
        {
          name: 'phone',
          type: 'text',
        },
      ],
    },
  ],
  timestamps: true,
}
