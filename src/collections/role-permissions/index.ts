import type { CollectionConfig } from 'payload'
import { rolePermissionsHooks } from './hooks'
import { rolePermissionsSchema } from './schema'

export const RolePermissions: CollectionConfig = {
  ...rolePermissionsSchema,
  hooks: rolePermissionsHooks,
}
