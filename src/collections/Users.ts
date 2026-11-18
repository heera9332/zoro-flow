import type { CollectionConfig, Field, Where } from 'payload'
import { accessFor, hasPermission } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'
import {
  NOTIFICATION_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  deepMergePreferences,
} from '../constants/notificationPreferences'

export { DEFAULT_NOTIFICATION_PREFERENCES, deepMergePreferences }

const createPreferenceItem = (
  name: string,
  label: string,
  description?: string
): Field => ({
  type: 'group',
  name,
  label,
  admin: description ? { description } : undefined,
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'inApp',
          label: 'In-App',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            width: '50%',
          },
        },
        {
          name: 'email',
          label: 'Email',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            width: '50%',
          },
        },
      ],
    },
  ],
})

const createCategoryCollapsible = (
  name: string,
  label: string,
  description: string,
  items: Array<{ key: string; label: string; description: string }>
): Field => ({
  type: 'collapsible',
  label,
  admin: {
    initCollapsed: false,
    description,
  },
  fields: [
    {
      type: 'group',
      name,
      label: false,
      fields: items.map((item) =>
        createPreferenceItem(item.key, item.label, item.description)
      ),
    },
  ],
})

const notificationPreferenceFields: Field[] = NOTIFICATION_CATEGORIES.map((category) =>
  createCategoryCollapsible(
    category.key,
    category.label,
    category.description,
    category.items
  )
)

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'displayName', 'status', 'roles', 'createdAt'],
  },
  endpoints: [
    {
      path: '/notification-preferences',
      method: 'get',
      handler: async (req) => {
        if (!req.user?.id) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const user = await req.payload.findByID({
          collection: 'users',
          id: req.user.id,
          depth: 0,
          overrideAccess: true,
          req,
        })

        const preferences = deepMergePreferences(
          DEFAULT_NOTIFICATION_PREFERENCES,
          user?.notificationPreferences
        )

        return Response.json({ preferences })
      },
    },
    {
      path: '/notification-preferences',
      method: 'patch',
      handler: async (req) => {
        if (!req.user?.id) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        let body: any
        try {
          body = typeof req.json === 'function' ? await req.json() : (req as any).data || (req as any).body
        } catch {
          return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
        }

        if (!body || typeof body !== 'object') {
          return Response.json({ error: 'Invalid preferences payload' }, { status: 400 })
        }

        const existingUser = await req.payload.findByID({
          collection: 'users',
          id: req.user.id,
          depth: 0,
          overrideAccess: true,
          req,
        })

        const currentMerged = deepMergePreferences(
          DEFAULT_NOTIFICATION_PREFERENCES,
          existingUser?.notificationPreferences
        )

        const incomingPreferences = body.preferences || body
        const updatedPreferences = deepMergePreferences(currentMerged, incomingPreferences)

        const updatedUser = await req.payload.update({
          collection: 'users',
          id: req.user.id,
          data: {
            notificationPreferences: updatedPreferences,
          },
          overrideAccess: true,
          req,
        })

        return Response.json({
          success: true,
          preferences: updatedUser.notificationPreferences,
        })
      },
    },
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

        // Synchronize incoming notificationPreferences object into individual category fields
        if (data?.notificationPreferences && typeof data.notificationPreferences === 'object') {
          for (const catKey of Object.keys(data.notificationPreferences)) {
            data[catKey] = {
              ...(data[catKey] || {}),
              ...data.notificationPreferences[catKey],
            }
          }
        }

        return data
      },
    ],
    afterRead: [
      ({ doc }) => {
        if (doc) {
          doc.notificationPreferences = deepMergePreferences(
            DEFAULT_NOTIFICATION_PREFERENCES,
            {
              accountAndSecurity: doc.accountAndSecurity,
              projects: doc.projects,
              issuesAndTasks: doc.issuesAndTasks,
              commentsAndMentions: doc.commentsAndMentions,
              assignments: doc.assignments,
              activityAndUpdates: doc.activityAndUpdates,
              approvals: doc.approvals,
              deadlinesAndReminders: doc.deadlinesAndReminders,
              billingAndPayments: doc.billingAndPayments,
              systemAndInfrastructure: doc.systemAndInfrastructure,
              productUpdates: doc.productUpdates,
              marketing: doc.marketing,
            }
          )
        }
        return doc
      },
    ],
    afterChange: [
      async ({ doc, req, operation, previousDoc }) => {
        void logAuditEvent({
          req,
          action: `users.${operation}`,
          module: 'users',
          resourceId: String(doc.id),
          details: {
            email: doc.email,
            displayName: doc.displayName,
            status: doc.status,
          },
        })

        if (operation === 'update' && previousDoc && previousDoc.status !== doc.status) {
          void logAuditEvent({
            req,
            action: 'users.status_change',
            module: 'users',
            resourceId: String(doc.id),
            details: {
              email: doc.email,
              oldStatus: previousDoc.status,
              newStatus: doc.status,
            },
          })
        }
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        void logAuditEvent({
          req,
          action: 'users.delete',
          module: 'users',
          resourceId: String(doc.id),
          details: {
            email: doc.email,
            displayName: doc.displayName,
          },
        })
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
      type: 'tabs',
      tabs: [
        {
          label: 'Profile',
          fields: [
            {
              type: 'group',
              name: 'profile',
              label: 'Profile',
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
        },
        {
          label: 'Notification Preferences',
          description:
            'Configure real-time In-App and Email notification delivery channels for system events.',
          fields: notificationPreferenceFields,
        },
      ],
    },
    {
      name: 'notificationPreferences',
      type: 'json',
      virtual: true,
      admin: {
        hidden: true,
      },
    },
  ],
  timestamps: true,
}
