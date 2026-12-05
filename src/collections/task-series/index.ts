import type { CollectionConfig } from 'payload'
import { taskSeriesEndpoints } from './feature'
import { taskSeriesHooks } from './hooks'
import { taskSeriesSchema } from './schema'

export const TaskSeries: CollectionConfig = {
  ...taskSeriesSchema,
  endpoints: taskSeriesEndpoints,
  hooks: taskSeriesHooks,
}
