import type { PayloadRequest } from 'payload'

export interface LogAuditOptions {
  req: PayloadRequest
  action: string
  module?: string
  resourceId?: string
  details?: Record<string, unknown>
  userId?: string | number
}

export async function logAuditEvent({
  req,
  action,
  module,
  resourceId,
  details,
  userId,
}: LogAuditOptions): Promise<void> {
  try {
    const actorId = userId ?? req.user?.id

    await req.payload.create({
      collection: 'audit-logs',
      data: {
        user: actorId as any,
        action,
        module,
        resourceId,
        details,
        ipAddress: req.headers?.get?.('x-forwarded-for') || undefined,
        timestamp: new Date().toISOString(),
      },
      overrideAccess: true,
      req,
    })
  } catch (error) {
    // Fail-safe: do not crash main workflow if audit logging encounters an issue
    console.error('Failed to log audit event:', error)
  }
}
