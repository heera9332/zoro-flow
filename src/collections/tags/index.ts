import type { CollectionConfig } from 'payload'
import { tagsHooks } from './hooks'
import { tagsSchema } from './schema'

export const Tags: CollectionConfig = {
  ...tagsSchema,
  hooks: tagsHooks,
}
