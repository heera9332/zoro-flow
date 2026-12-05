import type { CollectionConfig } from 'payload'
import { notificationsEndpoints } from './feature'
import { notificationsHooks } from './hooks'
import { notificationsSchema } from './schema'

export const Notifications: CollectionConfig = {
  ...notificationsSchema,
  endpoints: notificationsEndpoints,
  hooks: notificationsHooks,
}
