import type { CollectionConfig, Field } from 'payload'
import { accessFor, hasPermission, isActiveUser } from '@/access/rbac'
import { NOTIFICATION_CATEGORIES } from '@/constants/notificationPreferences'

const createPreferenceItem = (name: string, label: string, description?: string): Field => ({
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
  items: Array<{ key: string; label: string; description: string }>,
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
      fields: items.map((item) => createPreferenceItem(item.key, item.label, item.description)),
    },
  ],
})

const notificationPreferenceFields: Field[] = NOTIFICATION_CATEGORIES.map((category) =>
  createCategoryCollapsible(category.key, category.label, category.description, category.items),
)

export const usersSchema: Omit<CollectionConfig, 'hooks' | 'endpoints'> = {
  slug: 'users',
  auth: {
    tokenExpiration: 60 * 60 * 24 * 7, // 7 days
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'displayName', 'status', 'roles', 'createdAt'],
  },
  access: {
    admin: ({ req }) => isActiveUser(req),
    read: accessFor('employees.view', 'employees', true),
    create: async ({ req }) => {
      if (req.user?.id) {
        return hasPermission(req, 'employees.create')
      }
      const count = await req.payload.count({
        collection: 'users',
        overrideAccess: true,
      })
      if (count.totalDocs === 0) return true
      return hasPermission(req, 'employees.create')
    },
    update: accessFor('employees.update', 'employees', true),
    delete: accessFor('employees.delete', 'employees'),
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
        {
          label: 'Connected Accounts',
          description:
            'Connect your Google account so you can sign in with Google or email and password.',
          fields: [
            {
              name: 'googleAccountSettings',
              type: 'ui',
              admin: {
                components: {
                  Field:
                    '@/collections/users/components/GoogleAccountSettings#GoogleAccountSettings',
                },
              },
            },
            {
              name: 'googleAccount',
              type: 'group',
              admin: {
                hidden: true,
              },
              access: {
                read: async ({ req, doc, id }) => {
                  if (!req.user?.id) return false
                  const targetId = doc?.id ?? id
                  if (
                    targetId !== undefined &&
                    targetId !== null &&
                    String(targetId) === String(req.user.id)
                  ) {
                    return true
                  }
                  return hasPermission(req, 'employees.view')
                },
                update: () => false,
              },
              fields: [
                {
                  name: 'googleId',
                  type: 'text',
                  unique: true,
                  index: true,
                },
                {
                  name: 'email',
                  type: 'text',
                },
                {
                  name: 'connectedAt',
                  type: 'date',
                  admin: {
                    date: {
                      pickerAppearance: 'dayAndTime',
                    },
                  },
                },
              ],
            },
          ],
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
