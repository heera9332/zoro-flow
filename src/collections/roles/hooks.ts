import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { guardSystemRoleUpdate } from './feature'

export const rolesHooks: NonNullable<CollectionConfig['hooks']> = {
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
      if (operation === 'update') {
        return guardSystemRoleUpdate(data, originalDoc)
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
}
