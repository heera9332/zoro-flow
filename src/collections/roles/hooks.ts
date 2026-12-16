import type { CollectionConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { guardSystemRoleUpdate } from './feature'

export const rolesHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeDelete: [
    async ({ req, id }) => {
      const role = await req.payload.findByID({
        collection: 'roles',
        id,
        depth: 0,
        overrideAccess: true,
        req,
      })
      if (role?.isSystem) {
        throw new Error('System roles cannot be deleted')
      }

      // Clean up child role-permissions inside the same transaction because
      // role_permissions.role_id is NOT NULL with ON DELETE SET NULL in Postgres.
      await req.payload.delete({
        collection: 'role-permissions',
        where: {
          role: {
            equals: id,
          },
        },
        overrideAccess: true,
        req,
      })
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
