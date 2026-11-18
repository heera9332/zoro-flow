import type { Payload, PayloadRequest } from 'payload'

export interface LogAuditOptions {
  req: PayloadRequest
  action: string
  module?: string
  resourceId?: string | number
  details?: Record<string, unknown>
  userId?: string | number
}

/**
 * Directly queues an audit event into the Payload job queue (`audit-logs` queue).
 * If the jobs queue is not ready or unavailable, falls back to direct creation.
 */
export async function queueAuditEvent({
  req,
  action,
  module,
  resourceId,
  details,
  userId,
}: LogAuditOptions): Promise<void> {
  try {
    const actorId = userId ?? req.user?.id
    const ipAddress = req.headers?.get?.('x-forwarded-for') || undefined
    const timestamp = new Date().toISOString()
    const cleanResourceId = resourceId !== undefined ? String(resourceId) : undefined
    const cleanUserId =
      actorId !== undefined
        ? typeof actorId === 'number'
          ? actorId
          : Number(actorId) || undefined
        : undefined

    if (req.payload?.jobs?.queue) {
      // Detach transactionID so the job queueing does not depend on parent transaction state
      const queueReq = {
        ...req,
        transactionID: undefined,
      } as PayloadRequest

      await req.payload.jobs.queue({
        task: 'logAuditEvent',
        input: {
          action,
          module: module || undefined,
          resourceId: cleanResourceId,
          userId: cleanUserId,
          details: details || {},
          ipAddress,
          timestamp,
        },
        queue: 'audit-logs',
        overrideAccess: true,
        req: queueReq,
      })
    } else {
      // Direct fallback if jobs system is not initialized (e.g., lightweight isolated scripts)
      await req.payload.create({
        collection: 'audit-logs',
        data: {
          user: actorId as any,
          action,
          module: module || undefined,
          resourceId: cleanResourceId,
          details,
          ipAddress,
          timestamp,
        },
        overrideAccess: true,
      })
    }
  } catch (error) {
    // Fail-safe: do not crash main workflow if audit logging encounters an issue
    console.error('Failed to queue audit event:', error)
  }
}

/**
 * Asynchronously queues an audit event in a completely non-blocking fashion.
 * The calling operation resolves immediately without waiting for the job queue or database insert.
 */
export function logAuditEvent(options: LogAuditOptions): Promise<void> {
  // Fire-and-forget: dispatch queueing without blocking the caller's main operation
  void queueAuditEvent(options).catch((error) => {
    console.error('Asynchronous audit log enqueue error:', error)
  })

  return Promise.resolve()
}

/**
 * Helper to process/drain jobs in the 'audit-logs' queue.
 * Useful for test suites, manual worker triggers, and cron handlers.
 */
export async function processAuditJobs(
  payload: Payload,
  options?: { limit?: number }
): Promise<unknown> {
  if (!payload?.jobs?.run) {
    return null
  }

  // Drain jobs in queue
  let remaining = true
  let lastResult: unknown = null

  while (remaining) {
    const result = (await payload.jobs.run({
      queue: 'audit-logs',
      limit: options?.limit ?? 50,
      overrideAccess: true,
    })) as { remainingJobsFromQueried?: number; jobStatus?: Record<string, unknown> } | undefined

    lastResult = result
    const processedCount = Object.keys(result?.jobStatus || {}).length
    if (!result || processedCount === 0) {
      remaining = false
    }
  }

  return lastResult
}
