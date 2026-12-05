import type { CollectionConfig } from 'payload'
import { notificationTemplateCategoriesHooks } from './hooks'
import { notificationTemplateCategoriesSchema } from './schema'

export const NotificationTemplateCategories: CollectionConfig = {
  ...notificationTemplateCategoriesSchema,
  hooks: notificationTemplateCategoriesHooks,
}
