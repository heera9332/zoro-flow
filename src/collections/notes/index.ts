import type { CollectionConfig } from 'payload'
import { notesEndpoints } from './feature'
import { notesHooks } from './hooks'
import { notesSchema } from './schema'

export const Notes: CollectionConfig = {
  ...notesSchema,
  endpoints: notesEndpoints,
  hooks: notesHooks,
}
