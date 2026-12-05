import type { CollectionConfig } from 'payload'
import { rolesHooks } from './hooks'
import { rolesSchema } from './schema'

export const Roles: CollectionConfig = {
  ...rolesSchema,
  hooks: rolesHooks,
}
