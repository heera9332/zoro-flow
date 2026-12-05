import type { CollectionConfig } from 'payload'
import { mediaHooks } from './hooks'
import { mediaSchema } from './schema'

export const Media: CollectionConfig = {
  ...mediaSchema,
  hooks: mediaHooks,
}
