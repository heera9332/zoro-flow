import type { TaskConfig } from 'payload'

export const logAuditTask: TaskConfig<'logAuditEvent'> = {
  slug: 'logAuditEvent',
  label: 'Log Audit Event',
  inputSchema: [
    {
      name: 'action',
      type: 'text',
      required: true,
    },
    {
      name: 'module',
      type: 'text',
    },
    {
      name: 'resourceId',
      type: 'text',
    },
    {
      name: 'userId',
      type: 'number',
    },
    {
      name: 'details',
      type: 'json',
    },
    {
      name: 'ipAddress',
      type: 'text',
    },
    {
      name: 'timestamp',
      type: 'text',
    },
  ],
  outputSchema: [
    {
      name: 'auditLogId',
      type: 'text',
    },
  ],
  handler: async ({ input, req }) => {
    const doc = await req.payload.create({
      collection: 'audit-logs',
      data: {
        action: input.action,
        module: input.module || undefined,
        resourceId: input.resourceId || undefined,
        user: input.userId as any,
        details: (input.details as Record<string, unknown>) || undefined,
        ipAddress: input.ipAddress || undefined,
        timestamp: input.timestamp || new Date().toISOString(),
      },
      overrideAccess: true,
    })

    return {
      output: {
        auditLogId: String(doc.id),
      },
    }
  },
}
