import type { CollectionConfig } from 'payload'
import { commentsHooks } from './hooks'
import { commentsSchema } from './schema'

export const Comments: CollectionConfig = {
  ...commentsSchema,
  hooks: commentsHooks,
}
