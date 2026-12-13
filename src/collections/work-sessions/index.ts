import type { CollectionConfig } from 'payload'
import { workSessionsHooks } from './hooks'
import { WorkSessions as WorkSessionsSchema } from './schema'

export const WorkSessions: CollectionConfig = {
  ...WorkSessionsSchema,
  hooks: workSessionsHooks,
}
