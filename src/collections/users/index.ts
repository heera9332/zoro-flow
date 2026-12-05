import type { CollectionConfig } from 'payload'
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  deepMergePreferences,
  usersEndpoints,
} from './feature'
import { usersHooks } from './hooks'
import { usersSchema } from './schema'

export { DEFAULT_NOTIFICATION_PREFERENCES, deepMergePreferences }

export const Users: CollectionConfig = {
  ...usersSchema,
  endpoints: usersEndpoints,
  hooks: usersHooks,
}
