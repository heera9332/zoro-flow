import type { CollectionConfig } from 'payload'
import { permissionsHooks } from './hooks'
import { permissionsSchema } from './schema'

export const Permissions: CollectionConfig = {
  ...permissionsSchema,
  hooks: permissionsHooks,
}
