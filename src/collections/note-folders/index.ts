import type { CollectionConfig } from 'payload'
import { noteFoldersEndpoints } from './feature'
import { noteFoldersHooks } from './hooks'
import { noteFoldersSchema } from './schema'

export const NoteFolders: CollectionConfig = {
  ...noteFoldersSchema,
  endpoints: noteFoldersEndpoints,
  hooks: noteFoldersHooks,
}
