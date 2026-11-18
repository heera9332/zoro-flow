import type { CollectionConfig } from 'payload'
import { accessFor } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'

export const NotificationTemplateCategories: CollectionConfig = {
  slug: 'notification-template-categories',
  labels: {
    singular: 'Notification Template Category',
    plural: 'Notification Template Categories',
  },
  admin: {
    useAsTitle: 'name',
    group: 'Settings',
    defaultColumns: ['name', 'key', 'slug', 'type', 'status', 'isSystem', 'order'],
  },
  access: {
    // Authenticated users can view available notification template categories
    read: ({ req }) => Boolean(req.user?.id),
    // Only administrators with settings update permission can manage categories
    create: accessFor('settings.update'),
    update: accessFor('settings.update'),
    delete: accessFor('settings.update'),
  },
  hooks: {
    beforeDelete: [
      async ({ req, id }) => {
        const category = await req.payload.findByID({
          collection: 'notification-template-categories',
          id,
          overrideAccess: true,
        })
        if (category?.isSystem) {
          throw new Error('System notification template categories cannot be deleted')
        }
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        if (operation === 'update' && originalDoc) {
          // Key is immutable once created
          if ('key' in data && data.key !== originalDoc.key) {
            throw new Error('Notification template category key is read-only and cannot be modified')
          }

          if (originalDoc.isSystem) {
            if (data.isSystem === false) {
              data.isSystem = true
            }
            if (data.slug && data.slug !== originalDoc.slug) {
              throw new Error('System notification template category slugs cannot be modified')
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
          action: `notification-template-categories.${operation}`,
          module: 'notifications',
          resourceId: String(doc.id),
          details: {
            name: doc.name,
            key: doc.key,
            slug: doc.slug,
            type: doc.type,
          },
        })
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await logAuditEvent({
          req,
          action: 'notification-template-categories.delete',
          module: 'notifications',
          resourceId: String(doc.id),
          details: {
            name: doc.name,
            key: doc.key,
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
      admin: {
        description: 'Display name of the category (e.g. Issues & Tasks, Projects). Can be renamed as needed.',
      },
    },
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      access: {
        update: () => false, // Key is read-only once created
      },
      admin: {
        readOnly: true,
        description: 'Read-only programmatic key (e.g., issuesAndTasks, accountAndSecurity)',
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        description: 'Unique URL-friendly slug identifier (e.g., issues-tasks, account-security)',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Summary of the notifications and templates contained in this category',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      defaultValue: 'preference',
      options: [
        { label: 'User Preference', value: 'preference' },
        { label: 'System & Security', value: 'system' },
      ],
      index: true,
      admin: {
        description: 'Whether this category represents user-customizable preferences or critical system alerts',
      },
    },
    {
      name: 'icon',
      type: 'text',
      admin: {
        description: 'Icon identifier (e.g., Shield, CheckSquare, Server, Folder, MessageSquare)',
      },
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Display order in preferences and UI listings',
      },
    },
    {
      name: 'channels',
      type: 'select',
      hasMany: true,
      defaultValue: ['inApp', 'email'],
      options: [
        { label: 'In-App', value: 'inApp' },
        { label: 'Email', value: 'email' },
      ],
      admin: {
        description: 'Supported delivery channels for templates in this category',
      },
    },
    {
      name: 'subcategories',
      type: 'array',
      labels: {
        singular: 'Subcategory / Event',
        plural: 'Subcategories / Events',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
        },
        {
          name: 'key',
          type: 'text',
          required: true,
        },
        {
          name: 'description',
          type: 'text',
        },
        {
          name: 'defaultInApp',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'defaultEmail',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'isSystem',
          type: 'checkbox',
          defaultValue: false,
        },
      ],
    },
    {
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'System categories cannot be deleted or have their slugs changed',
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
      admin: {
        position: 'sidebar',
      },
    },
  ],
  timestamps: true,
}
