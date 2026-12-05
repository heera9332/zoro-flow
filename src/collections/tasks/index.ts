import type { CollectionConfig } from 'payload'
import { tasksHooks } from './hooks'
import { tasksSchema } from './schema'

export const Tasks: CollectionConfig = {
  ...tasksSchema,
  hooks: tasksHooks,
}
