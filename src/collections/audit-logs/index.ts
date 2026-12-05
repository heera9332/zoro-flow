import type { CollectionConfig } from 'payload'
import { auditLogsHooks } from './hooks'
import { auditLogsSchema } from './schema'

export const AuditLogs: CollectionConfig = {
  ...auditLogsSchema,
  hooks: auditLogsHooks,
}
