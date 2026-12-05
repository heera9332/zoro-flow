import type { CollectionConfig } from 'payload'
import { projectsHooks } from './hooks'
import { projectsSchema } from './schema'

export const Projects: CollectionConfig = {
  ...projectsSchema,
  hooks: projectsHooks,
}
