import type { CollectionConfig } from 'payload'
import { taskStatusesHooks } from './hooks'
import { taskStatusesSchema } from './schema'

export const TaskStatuses: CollectionConfig = {
  ...taskStatusesSchema,
  hooks: taskStatusesHooks,
}
