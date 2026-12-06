import type { GlobalConfig } from 'payload'
import { appAppearanceHooks } from './hooks'
import { appAppearanceSchema } from './schema'

export const AppAppearance: GlobalConfig = {
  ...appAppearanceSchema,
  hooks: appAppearanceHooks,
}
