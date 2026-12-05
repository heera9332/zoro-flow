import type { CollectionConfig } from 'payload'
import { teamsHooks } from './hooks'
import { teamsSchema } from './schema'

export const Teams: CollectionConfig = {
  ...teamsSchema,
  hooks: teamsHooks,
}
