import type { CollectionConfig } from 'payload'
import { accessFor } from '@/access/rbac'

export const notificationTemplatesSchema: Omit<CollectionConfig, 'hooks'> = {
  slug: 'notification-templates',
  labels: {
    singular: 'Notification Template',
    plural: 'Notification Templates',
  },
  admin: {
    useAsTitle: 'name',
    group: 'Settings',
    defaultColumns: ['name', 'key', 'category', 'type', 'status', 'isSystem'],
  },
  access: {
    read: ({ req }) => Boolean(req.user?.id),
    create: accessFor('settings.update'),
    update: accessFor('settings.update'),
    delete: accessFor('settings.update'),
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: {
        description:
          'Template name (e.g. Task Assigned, Password Reset Request). Can be renamed as needed.',
      },
    },
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      access: {
        update: () => false,
      },
      admin: {
        readOnly: true,
        description:
          'Read-only programmatic key matching system events (e.g. auth_password_reset, task_assigned)',
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        description: 'Unique URL-friendly slug identifier (e.g., auth-password-reset, task-assigned)',
      },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'notification-template-categories',
      required: true,
      index: true,
      admin: {
        description: 'Notification template category this template belongs to',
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
        description:
          'Whether this template relates to user-customizable preferences or critical system alerts',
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
        description: 'Supported delivery channels for this template',
      },
    },
    {
      name: 'availablePlaceholders',
      type: 'textarea',
      admin: {
        readOnly: true,
        rows: 5,
        description:
          'Available hardcoded placeholders for this template. Copy and insert {{tag}} into the subject, in-app message, or email body below.',
      },
    },
    {
      name: 'subject',
      type: 'text',
      required: true,
      admin: {
        description: 'Template subject/title with placeholder tags, e.g. "Assigned to task: {{taskTitle}}"',
      },
    },
    {
      name: 'inAppMessage',
      type: 'textarea',
      admin: {
        description:
          'In-app notification message with placeholder tags, e.g. "{{actorName}} assigned you to {{taskTitle}}"',
      },
    },
    {
      name: 'emailBody',
      type: 'textarea',
      admin: {
        description:
          'Email notification body with placeholder tags, e.g. "Hello {{recipientName}}, you were assigned..."',
      },
    },
    {
      name: 'variables',
      type: 'array',
      labels: {
        singular: 'Placeholder Variable',
        plural: 'Placeholder Variables',
      },
      access: {
        update: () => false,
      },
      admin: {
        readOnly: true,
        description: 'Hardcoded placeholder variables supported for this template (read-only)',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          admin: {
            description: 'Placeholder variable name, used as {{name}}',
          },
        },
        {
          name: 'description',
          type: 'text',
          admin: {
            description: 'Description of what this variable provides',
          },
        },
        {
          name: 'sampleValue',
          type: 'text',
          admin: {
            description: 'Sample preview value',
          },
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
        description: 'System templates cannot be deleted or have their slugs changed',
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
