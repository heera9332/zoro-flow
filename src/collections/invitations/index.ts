import type { CollectionConfig } from 'payload'
import { invitationsEndpoints } from './feature'
import { invitationsHooks } from './hooks'
import { invitationsSchema } from './schema'

export const Invitations: CollectionConfig = {
  ...invitationsSchema,
  endpoints: invitationsEndpoints,
  hooks: invitationsHooks,
}
