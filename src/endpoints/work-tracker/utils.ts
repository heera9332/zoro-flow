import type { PayloadRequest } from 'payload'
import { isValidWorkDate } from '@/collections/attendance/schema'
import type { Attendance, WorkSession } from '@/payload-types'

export const WORK_TRACKER_TIMEZONE = 'Asia/Kolkata'

export class WorkTrackerHttpError extends Error {
  readonly status: number

  constructor(message: string, status = 400) {
    super(message)
    this.name = 'WorkTrackerHttpError'
    this.status = status
  }
}

export function getWorkDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: WORK_TRACKER_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function validateWorkDateParam(value: string | null, label: string): string | undefined {
  if (!value || !value.trim()) return undefined
  const trimmed = value.trim()
  if (!isValidWorkDate(trimmed)) {
    throw new WorkTrackerHttpError(`Invalid ${label} parameter. Expected YYYY-MM-DD.`, 400)
  }
  return trimmed
}

export function parseBoundedInt(
  value: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!value) return fallback
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

export async function withTransaction<T>(
  req: PayloadRequest,
  callback: (txReq: PayloadRequest) => Promise<T>,
): Promise<T> {
  const transactionID = await req.payload.db.beginTransaction()

  if (transactionID == null) {
    throw new WorkTrackerHttpError('Database transactions are not enabled.', 500)
  }

  const txReq = {
    ...req,
    transactionID,
  } as PayloadRequest

  try {
    const result = await callback(txReq)
    await req.payload.db.commitTransaction(transactionID)
    return result
  } catch (error) {
    await req.payload.db.rollbackTransaction(transactionID)
    throw error
  }
}

export function isUniqueViolationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: unknown; message?: unknown; cause?: unknown }
  if (err.code === '23505') return true
  if (err.cause && typeof err.cause === 'object' && (err.cause as { code?: unknown }).code === '23505') {
    return true
  }
  const msg = typeof err.message === 'string' ? err.message.toLowerCase() : ''
  return msg.includes('duplicate key') || msg.includes('unique constraint')
}

export function calculateCompletedMinutes(
  sessions: Array<Pick<WorkSession, 'signInAt' | 'signOutAt' | 'status'>>,
): number {
  const totalMs = sessions.reduce((acc, item) => {
    if (item.status !== 'completed' || !item.signInAt || !item.signOutAt) {
      return acc
    }
    const start = new Date(item.signInAt).getTime()
    const end = new Date(item.signOutAt).getTime()
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      return acc
    }
    return acc + (end - start)
  }, 0)

  return Math.max(0, Math.floor(totalMs / 60000))
}

export function buildInternalWorkTrackerContext(
  req: PayloadRequest,
): Record<string, unknown> {
  return {
    ...(req.context && typeof req.context === 'object' ? req.context : {}),
    skipWorkTrackerScopeCheck: true,
    skipAttendanceAudit: true,
    skipWorkSessionAudit: true,
  }
}

export function serializeSession(session: WorkSession) {
  const signInMs = new Date(session.signInAt).getTime()
  const signOutMs = session.signOutAt ? new Date(session.signOutAt).getTime() : null
  const durationMinutes =
    signOutMs !== null && !Number.isNaN(signInMs) && !Number.isNaN(signOutMs)
      ? Math.max(0, Math.floor((signOutMs - signInMs) / 60000))
      : null

  return {
    id: session.id,
    attendanceId: typeof session.attendance === 'object' ? session.attendance.id : session.attendance,
    signInAt: session.signInAt,
    signOutAt: session.signOutAt ?? null,
    status: session.status,
    durationMinutes,
  }
}

export function serializeAttendanceSummary(doc: Attendance) {
  return {
    id: doc.id,
    workDate: doc.workDate,
    status: doc.status,
    firstSignIn: doc.firstSignIn ?? null,
    lastSignOut: doc.lastSignOut ?? null,
    totalWorkingMinutes: doc.totalWorkingMinutes ?? 0,
  }
}

export function errorJsonResponse(error: unknown, fallbackMessage: string): Response {
  if (error instanceof WorkTrackerHttpError) {
    return Response.json(
      {
        success: false,
        message: error.message,
      },
      { status: error.status },
    )
  }

  return Response.json(
    {
      success: false,
      message: error instanceof Error ? error.message : fallbackMessage,
    },
    { status: 400 },
  )
}
