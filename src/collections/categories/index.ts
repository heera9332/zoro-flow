import type { CollectionConfig } from 'payload'
import { categoriesHooks } from './hooks'
import { categoriesSchema } from './schema'

export const Categories: CollectionConfig = {
  ...categoriesSchema,
  hooks: categoriesHooks,
}
