import type { CollectionConfig } from 'payload'
import { accessFor } from '../access/rbac'
import { logAuditEvent } from '../services/auditService'

export const NotificationTemplates: CollectionConfig = {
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
    // Authenticated users can read notification templates
    read: ({ req }) => Boolean(req.user?.id),
    // Only administrators can create, update, or delete notification templates
    create: accessFor('settings.update'),
    update: accessFor('settings.update'),
    delete: accessFor('settings.update'),
  },
  hooks: {
    beforeDelete: [
      async ({ req, id }) => {
        const template = await req.payload.findByID({
          collection: 'notification-templates',
          id,
          overrideAccess: true,
        })
        if (template?.isSystem) {
          throw new Error('System notification templates cannot be deleted')
        }
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        if (!data) return data

        if (operation === 'update' && originalDoc) {
          // 1. Key is read-only and immutable once created
          if ('key' in data && data.key !== originalDoc.key) {
            throw new Error('Notification template key is read-only and cannot be modified')
          }

          // 2. Variables are hardcoded system definitions and cannot be altered
          if (originalDoc.variables) {
            data.variables = originalDoc.variables
          }

          // 3. System template protection
          if (originalDoc.isSystem) {
            if (data.isSystem === false) {
              data.isSystem = true
            }
            if (data.slug && data.slug !== originalDoc.slug) {
              throw new Error('System notification template slugs cannot be modified')
            }
          }
        }

        // 4. Populate / update availablePlaceholders display text from variables
        const variablesList = (data.variables || originalDoc?.variables || []) as Array<{
          name: string
          description?: string
          sampleValue?: string
        }>

        if (variablesList.length > 0) {
          data.availablePlaceholders = variablesList
            .map(
              (v) =>
                `{{${v.name}}}${v.description ? ` — ${v.description}` : ''}${
                  v.sampleValue ? ` (e.g. "${v.sampleValue}")` : ''
                }`
            )
            .join('\n')
        }

        // 5. Placeholder hardening: validate that all {{placeholder}} tags used in template text are valid
        const allowedVariableNames = new Set(variablesList.map((v) => v.name))
        const fieldsToCheck = [data.subject, data.inAppMessage, data.emailBody].filter(Boolean) as string[]

        for (const text of fieldsToCheck) {
          const matches = text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)
          for (const match of matches) {
            const varName = match[1]
            if (!allowedVariableNames.has(varName)) {
              throw new Error(
                `Invalid placeholder "{{${varName}}}". Hardcoded placeholders for this template are: ${Array.from(
                  allowedVariableNames
                )
                  .map((n) => `{{${n}}}`)
                  .join(', ')}`
              )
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
          action: `notification-templates.${operation}`,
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
          action: 'notification-templates.delete',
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
        description: 'Template name (e.g. Task Assigned, Password Reset Request). Can be renamed as needed.',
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
        description: 'Read-only programmatic key matching system events (e.g. auth_password_reset, task_assigned)',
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
        description: 'Whether this template relates to user-customizable preferences or critical system alerts',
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
        description: 'In-app notification message with placeholder tags, e.g. "{{actorName}} assigned you to {{taskTitle}}"',
      },
    },
    {
      name: 'emailBody',
      type: 'textarea',
      admin: {
        description: 'Email notification body with placeholder tags, e.g. "Hello {{recipientName}}, you were assigned..."',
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
        update: () => false, // Variables are hardcoded and cannot be edited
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
