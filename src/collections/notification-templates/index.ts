import type { CollectionConfig } from 'payload'
import { notificationTemplatesHooks } from './hooks'
import { notificationTemplatesSchema } from './schema'

export const NotificationTemplates: CollectionConfig = {
  ...notificationTemplatesSchema,
  hooks: notificationTemplatesHooks,
}
