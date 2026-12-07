import type { Payload, PayloadRequest } from 'payload'
import { commitTransaction, initTransaction, killTransaction } from 'payload'
import { getRelationId, hasPermission } from '@/access/rbac'
import { resolveTaskStatusInfo } from '@/collections/tasks/feature'
import type { Task, TaskSeries } from '@/payload-types'
import { logAuditEvent } from '@/services/auditService'

export type RRuleFreq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
export type WeekdayCode = 'SU' | 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA'

const WEEKDAY_MAP: Record<WeekdayCode, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
}

const VALID_FREQS = new Set<RRuleFreq>(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'])
const VALID_WEEKDAYS = new Set<WeekdayCode>(['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'])

export interface ParsedRRule {
  freq: RRuleFreq
  interval: number
  byDay: WeekdayCode[]
  byMonthDay: number[]
  byMonth: number[]
  count?: number
  until?: Date
}

export class TaskSeriesError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

/**
 * Validates that a timezone string is accepted by the Intl runtime.
 */
export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/**
 * Formats a Date into `YYYY-MM-DD` within the given IANA timezone.
 */
export function formatDateKeyInTimezone(date: Date, timezone = 'Asia/Kolkata'): string {
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC'
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

/**
 * Extracts year, month (1-12), day (1-31), and weekday (0=SU..6=SA) in the target timezone.
 */
function getZonedDateParts(
  date: Date,
  timezone: string,
): { year: number; month: number; day: number; weekday: number } {
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC'
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date)

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? 1970)
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? 1)
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1)
  const wdStr = (parts.find((p) => p.type === 'weekday')?.value ?? 'Sun').slice(0, 2).toUpperCase()
  const weekday = WEEKDAY_MAP[(wdStr as WeekdayCode)] ?? date.getUTCDay()

  return { year, month, day, weekday }
}

function addDaysUtc(date: Date, days: number): Date {
  const copy = new Date(date.getTime())
  copy.setUTCDate(copy.getUTCDate() + days)
  return copy
}

function parseRRuleUntil(raw: string): Date | null {
  const cleaned = raw.trim()
  // Support basic YYYYMMDD or YYYYMMDDTHHMMSSZ or ISO date
  const compactMatch = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/.exec(cleaned)
  if (compactMatch) {
    const [, y, m, d, hh = '23', mm = '59', ss = '59'] = compactMatch
    const parsed = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)))
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }

  const parsed = new Date(cleaned)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * Parses an iCalendar RRULE string (supporting FREQ, INTERVAL, BYDAY, BYMONTHDAY, BYMONTH, COUNT, UNTIL).
 */
export function parseRRule(ruleString: string): ParsedRRule {
  if (!ruleString || typeof ruleString !== 'string') {
    throw new TaskSeriesError('invalid_rrule', 'Recurrence rule (RRULE) is required.', 400)
  }

  const normalized = ruleString.trim().replace(/^RRULE:/i, '')
  const segments = normalized
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)

  if (segments.length === 0) {
    throw new TaskSeriesError('invalid_rrule', 'Recurrence rule cannot be empty.', 400)
  }

  let freq: RRuleFreq | undefined
  let interval = 1
  const byDay: WeekdayCode[] = []
  const byMonthDay: number[] = []
  const byMonth: number[] = []
  let count: number | undefined
  let until: Date | undefined

  for (const seg of segments) {
    const eqIdx = seg.indexOf('=')
    if (eqIdx <= 0) {
      throw new TaskSeriesError('invalid_rrule', `Malformed RRULE segment "${seg}".`, 400)
    }

    const key = seg.slice(0, eqIdx).trim().toUpperCase()
    const value = seg.slice(eqIdx + 1).trim().toUpperCase()

    switch (key) {
      case 'FREQ': {
        if (!VALID_FREQS.has(value as RRuleFreq)) {
          throw new TaskSeriesError(
            'invalid_rrule',
            `Unsupported RRULE frequency "${value}". Use DAILY, WEEKLY, MONTHLY, or YEARLY.`,
            400,
          )
        }
        freq = value as RRuleFreq
        break
      }
      case 'INTERVAL': {
        const parsed = Number(value)
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1000) {
          throw new TaskSeriesError('invalid_rrule', 'RRULE INTERVAL must be a positive integer.', 400)
        }
        interval = parsed
        break
      }
      case 'BYDAY': {
        for (const item of value.split(',').map((d) => d.trim()).filter(Boolean)) {
          const code = item.slice(-2) as WeekdayCode
          if (!VALID_WEEKDAYS.has(code)) {
            throw new TaskSeriesError('invalid_rrule', `Invalid BYDAY value "${item}".`, 400)
          }
          if (!byDay.includes(code)) byDay.push(code)
        }
        break
      }
      case 'BYMONTHDAY': {
        for (const item of value.split(',').map((d) => d.trim()).filter(Boolean)) {
          const dayNum = Number(item)
          if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) {
            throw new TaskSeriesError('invalid_rrule', `Invalid BYMONTHDAY value "${item}".`, 400)
          }
          if (!byMonthDay.includes(dayNum)) byMonthDay.push(dayNum)
        }
        break
      }
      case 'BYMONTH': {
        for (const item of value.split(',').map((d) => d.trim()).filter(Boolean)) {
          const monthNum = Number(item)
          if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
            throw new TaskSeriesError('invalid_rrule', `Invalid BYMONTH value "${item}".`, 400)
          }
          if (!byMonth.includes(monthNum)) byMonth.push(monthNum)
        }
        break
      }
      case 'COUNT': {
        const parsed = Number(value)
        if (!Number.isInteger(parsed) || parsed < 1) {
          throw new TaskSeriesError('invalid_rrule', 'RRULE COUNT must be a positive integer.', 400)
        }
        count = parsed
        break
      }
      case 'UNTIL': {
        const parsed = parseRRuleUntil(value)
        if (!parsed) {
          throw new TaskSeriesError('invalid_rrule', `Invalid RRULE UNTIL date "${value}".`, 400)
        }
        until = parsed
        break
      }
      default:
        break
    }
  }

  if (!freq) {
    throw new TaskSeriesError('invalid_rrule', 'RRULE must specify FREQ (DAILY, WEEKLY, MONTHLY, or YEARLY).', 400)
  }

  return {
    freq,
    interval,
    byDay,
    byMonthDay,
    byMonth,
    count,
    until,
  }
}

/**
 * Serializes structured recurrence parameters into a canonical iCalendar RRULE string.
 */
export function buildRRule(options: {
  freq: RRuleFreq
  interval?: number
  byDay?: WeekdayCode[]
  byMonthDay?: number[]
  byMonth?: number[]
}): string {
  const parts: string[] = [`FREQ=${options.freq}`]
  if (options.interval && options.interval > 1) {
    parts.push(`INTERVAL=${Math.floor(options.interval)}`)
  }
  if (options.byDay && options.byDay.length > 0) {
    parts.push(`BYDAY=${options.byDay.join(',')}`)
  }
  if (options.byMonthDay && options.byMonthDay.length > 0) {
    parts.push(`BYMONTHDAY=${options.byMonthDay.join(',')}`)
  }
  if (options.byMonth && options.byMonth.length > 0) {
    parts.push(`BYMONTH=${options.byMonth.join(',')}`)
  }
  return parts.join(';')
}

/**
 * Calculates scheduled occurrence dates for a series starting at `startDate`, optionally returning
 * occurrences strictly after `afterDate` up to `untilDate` and `maxResults`.
 */
export function calculateScheduledOccurrences({
  startDate,
  recurrenceRule,
  timezone = 'Asia/Kolkata',
  afterDate,
  untilDate,
  endType = 'never',
  endDate,
  occurrenceLimit,
  maxResults = 25,
}: {
  startDate: Date | string
  recurrenceRule: string
  timezone?: string
  afterDate?: Date | string | null
  untilDate?: Date | string | null
  endType?: 'never' | 'date' | 'count' | null
  endDate?: Date | string | null
  occurrenceLimit?: number | null
  maxResults?: number
}): Date[] {
  const parsed = parseRRule(recurrenceRule)
  const start = new Date(startDate)
  if (Number.isNaN(start.getTime())) {
    throw new TaskSeriesError('invalid_start_date', 'Series startDate is invalid.', 400)
  }

  const startParts = getZonedDateParts(start, timezone)
  const startKey = formatDateKeyInTimezone(start, timezone)
  const afterKey = afterDate ? formatDateKeyInTimezone(new Date(afterDate), timezone) : null

  const effectiveLimits: Date[] = []
  if (parsed.until) effectiveLimits.push(parsed.until)
  if (endType === 'date' && endDate) {
    const parsedEnd = new Date(endDate)
    if (!Number.isNaN(parsedEnd.getTime())) effectiveLimits.push(parsedEnd)
  }
  if (untilDate) {
    const parsedUntil = new Date(untilDate)
    if (!Number.isNaN(parsedUntil.getTime())) effectiveLimits.push(parsedUntil)
  }
  const maxDateMs = effectiveLimits.length
    ? Math.min(...effectiveLimits.map((d) => d.getTime()))
    : null

  const effectiveCountLimit =
    endType === 'count' && occurrenceLimit && occurrenceLimit > 0
      ? parsed.count
        ? Math.min(occurrenceLimit, parsed.count)
        : occurrenceLimit
      : parsed.count

  const startMondayIndex = (() => {
    const utcDay = Date.UTC(startParts.year, startParts.month - 1, startParts.day)
    const daysSinceEpoch = Math.floor(utcDay / 86_400_000)
    // Shift so Monday = start of week (epoch 1970-01-01 was Thursday)
    return Math.floor((daysSinceEpoch + 3) / 7)
  })()

  const matchesRule = (candidate: Date): boolean => {
    const p = getZonedDateParts(candidate, timezone)
    const utcCandidateDay = Date.UTC(p.year, p.month - 1, p.day)
    const utcStartDay = Date.UTC(startParts.year, startParts.month - 1, startParts.day)
    const diffDays = Math.round((utcCandidateDay - utcStartDay) / 86_400_000)
    if (diffDays < 0) return false

    if (parsed.freq === 'DAILY') {
      return diffDays % parsed.interval === 0
    }

    if (parsed.freq === 'WEEKLY') {
      const daysSinceEpoch = Math.floor(utcCandidateDay / 86_400_000)
      const weekIndex = Math.floor((daysSinceEpoch + 3) / 7)
      const diffWeeks = weekIndex - startMondayIndex
      if (diffWeeks % parsed.interval !== 0) return false

      const allowedWeekdays =
        parsed.byDay.length > 0 ? parsed.byDay.map((d) => WEEKDAY_MAP[d]) : [startParts.weekday]
      return allowedWeekdays.includes(p.weekday)
    }

    if (parsed.freq === 'MONTHLY') {
      const diffMonths = (p.year - startParts.year) * 12 + (p.month - startParts.month)
      if (diffMonths < 0 || diffMonths % parsed.interval !== 0) return false

      const allowedDays =
        parsed.byMonthDay.length > 0 ? parsed.byMonthDay : [startParts.day]
      return allowedDays.includes(p.day)
    }

    // YEARLY
    const diffYears = p.year - startParts.year
    if (diffYears < 0 || diffYears % parsed.interval !== 0) return false
    const allowedMonths = parsed.byMonth.length > 0 ? parsed.byMonth : [startParts.month]
    const allowedDays = parsed.byMonthDay.length > 0 ? parsed.byMonthDay : [startParts.day]
    return allowedMonths.includes(p.month) && allowedDays.includes(p.day)
  }

  const results: Date[] = []
  let totalMatchedInSeries = 0
  // Scan up to 10 years of days safely without risking infinite loops
  const maxScanDays = 3650

  for (let offset = 0; offset <= maxScanDays; offset++) {
    const candidate = addDaysUtc(start, offset)
    if (maxDateMs !== null && candidate.getTime() > maxDateMs) {
      break
    }

    const candidateKey = formatDateKeyInTimezone(candidate, timezone)
    if (candidateKey < startKey) continue

    if (!matchesRule(candidate)) continue

    totalMatchedInSeries += 1
    if (effectiveCountLimit !== undefined && totalMatchedInSeries > effectiveCountLimit) {
      break
    }

    if (afterKey && candidateKey <= afterKey) {
      continue
    }

    results.push(candidate)
    if (results.length >= maxResults) {
      break
    }
  }

  return results
}

/**
 * Resolves the initial workflow status ID for newly generated tasks (defaults to `'todo'`,
 * falling back to the lowest-order non-completed status).
 */
export async function resolveInitialTaskStatusId(
  payload: Payload,
  req?: PayloadRequest,
): Promise<number> {
  const todoInfo = await resolveTaskStatusInfo(payload, 'todo')
  if (todoInfo) {
    return Number(todoInfo.id)
  }

  const statuses = await payload.find({
    collection: 'task-statuses',
    where: {
      slug: {
        not_equals: 'completed',
      },
    },
    sort: 'order',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  })

  if (statuses.docs[0]) {
    return statuses.docs[0].id
  }

  throw new TaskSeriesError('missing_initial_status', 'No initial task status found in task-statuses.', 500)
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; cause?: { code?: string }; message?: string }
  const code = e.code || e.cause?.code
  if (code === '23505') return true
  return typeof e.message === 'string' && /unique constraint|duplicate key/i.test(e.message)
}

function extractRelationIds(values: unknown): Array<number> {
  if (!Array.isArray(values)) return []
  return values
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)
    .map(Number)
}

function addDaysToIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 86_400_000)
  return next.toISOString()
}

/**
 * Creates a TaskSeries from an existing task and links that task as sequence #1.
 */
export async function createTaskSeriesFromTask({
  payload,
  req,
  input,
}: {
  payload: Payload
  req: PayloadRequest
  input: {
    sourceTaskId: string | number
    title?: string
    repeatType: 'scheduled' | 'after-completion'
    recurrenceRule?: string
    timezone?: string
    startDate?: string
    endType?: 'never' | 'date' | 'count'
    endDate?: string
    occurrenceLimit?: number
    startDateShiftDays?: number
    dueDateShiftDays?: number
  }
}): Promise<{ series: TaskSeries; sourceTask: Task }> {
  if (!req.user?.id) {
    throw new TaskSeriesError('unauthorized', 'Authentication required.', 401)
  }

  const canCreate = await hasPermission(req, 'tasks.create')
  if (!canCreate) {
    throw new TaskSeriesError('forbidden', 'You do not have permission to create task series.', 403)
  }

  let sourceTask: Task | null = null
  try {
    sourceTask = (await payload.findByID({
      collection: 'tasks',
      id: input.sourceTaskId,
      depth: 0,
      overrideAccess: false,
      user: req.user,
      req,
    })) as Task
  } catch {
    sourceTask = null
  }

  if (!sourceTask) {
    throw new TaskSeriesError('task_not_found', 'Source task not found or not accessible.', 404)
  }

  if (getRelationId(sourceTask.parentTask) !== undefined) {
    throw new TaskSeriesError(
      'subtask_not_supported',
      'Subtasks cannot be converted into an independent recurring series.',
      400,
    )
  }

  if (getRelationId(sourceTask.recurrence?.taskSeries) !== undefined) {
    throw new TaskSeriesError(
      'already_in_series',
      'This task is already linked to a recurring task series.',
      409,
    )
  }

  // Verify user has update access on the source task before linking it
  const canUpdateSource = await payload
    .find({
      collection: 'tasks',
      where: { id: { equals: sourceTask.id } },
      depth: 0,
      limit: 1,
      overrideAccess: false,
      user: req.user,
      req,
    })
    .then((r) => r.totalDocs > 0)
    .catch(() => false)

  const hasTaskUpdate = await hasPermission(req, 'tasks.update')
  if (!canUpdateSource || !hasTaskUpdate) {
    throw new TaskSeriesError('forbidden', 'You do not have permission to configure recurrence on this task.', 403)
  }

  const timezone = input.timezone?.trim() || 'Asia/Kolkata'
  if (!isValidTimezone(timezone)) {
    throw new TaskSeriesError('invalid_timezone', `Invalid timezone "${timezone}".`, 400)
  }

  const startDateIso =
    input.startDate || sourceTask.startDate || sourceTask.dueDate || new Date().toISOString()
  const startDate = new Date(startDateIso)
  if (Number.isNaN(startDate.getTime())) {
    throw new TaskSeriesError('invalid_start_date', 'Invalid start date.', 400)
  }

  const endType = input.endType || 'never'
  if (endType === 'date' && !input.endDate) {
    throw new TaskSeriesError('end_date_required', 'End date is required when endType is "date".', 400)
  }
  if (endType === 'count' && (!input.occurrenceLimit || input.occurrenceLimit < 1)) {
    throw new TaskSeriesError(
      'occurrence_limit_required',
      'Occurrence limit (>= 1) is required when endType is "count".',
      400,
    )
  }

  let nextOccurrenceDate: string | null = null
  if (input.repeatType === 'scheduled') {
    if (!input.recurrenceRule?.trim()) {
      throw new TaskSeriesError('invalid_rrule', 'recurrenceRule is required for scheduled repetition.', 400)
    }
    const upcoming = calculateScheduledOccurrences({
      startDate,
      recurrenceRule: input.recurrenceRule,
      timezone,
      afterDate: startDate,
      endType,
      endDate: input.endDate,
      occurrenceLimit: input.occurrenceLimit,
      maxResults: 1,
    })
    nextOccurrenceDate = upcoming[0]?.toISOString() ?? null
  }

  const teamId = getRelationId(sourceTask.team)
  const assigneeId = getRelationId(sourceTask.assignee)
  const reportedToId = getRelationId(sourceTask.reportedTo)
  const createdById = getRelationId(sourceTask.createdBy) ?? req.user.id

  const shouldCommit = await initTransaction(req)

  try {
    const series = (await payload.create({
      collection: 'task-series',
      data: {
        title: input.title?.trim() || sourceTask.title,
        sourceTask: sourceTask.id,
        repeatType: input.repeatType,
        recurrenceRule: input.repeatType === 'scheduled' ? input.recurrenceRule?.trim() : undefined,
        timezone,
        startDate: startDate.toISOString(),
        endType,
        endDate: endType === 'date' ? input.endDate : undefined,
        occurrenceLimit: endType === 'count' ? input.occurrenceLimit : undefined,
        startDateShiftDays:
          input.repeatType === 'after-completion' ? (input.startDateShiftDays ?? 30) : undefined,
        dueDateShiftDays:
          input.repeatType === 'after-completion' ? (input.dueDateShiftDays ?? 30) : undefined,
        isActive: true,
        generatedCount: 1,
        lastGeneratedAt: new Date().toISOString(),
        nextOccurrenceDate,
        team: teamId !== undefined ? Number(teamId) : undefined,
        assignee: assigneeId !== undefined ? Number(assigneeId) : undefined,
        reportedTo: reportedToId !== undefined ? Number(reportedToId) : undefined,
        createdBy: Number(createdById),
      },
      context: {
        skipTaskSeriesHookValidation: true,
      },
      overrideAccess: true,
      req,
    })) as TaskSeries

    const occurrenceKey = formatDateKeyInTimezone(startDate, timezone)
    const updatedSource = (await payload.update({
      collection: 'tasks',
      id: sourceTask.id,
      data: {
        recurrence: {
          taskSeries: series.id,
          occurrenceDate: startDate.toISOString(),
          occurrenceKey,
          sequence: 1,
          isGenerated: false,
        },
      },
      context: {
        skipScopeEnforcement: true,
      },
      overrideAccess: true,
      req,
    })) as Task

    if (shouldCommit) {
      await commitTransaction(req)
    }

    void logAuditEvent({
      req,
      userId: req.user.id,
      action: 'task-series.create',
      module: 'task-series',
      resourceId: String(series.id),
      details: {
        sourceTaskId: sourceTask.id,
        repeatType: series.repeatType,
        recurrenceRule: series.recurrenceRule ?? null,
      },
    })

    return { series, sourceTask: updatedSource }
  } catch (err) {
    await killTransaction(req)
    throw err
  }
}

/**
 * Generates a single occurrence task (and clones subtask structure) inside a transaction,
 * preserving workflow status and resetting execution/time-tracking fields.
 */
export async function generateOccurrenceForSeries({
  payload,
  req,
  seriesId,
  occurrenceDate,
  occurrenceKey,
  nextStartDate,
  nextDueDate,
  nextOccurrenceAfterThis,
}: {
  payload: Payload
  req: PayloadRequest
  seriesId: string | number
  occurrenceDate: Date
  occurrenceKey: string
  nextStartDate?: string | null
  nextDueDate?: string | null
  nextOccurrenceAfterThis?: Date | null
}): Promise<{ created: boolean; task: Task | null; reason?: string }> {
  const shouldCommit = await initTransaction(req)

  try {
    const series = (await payload
      .findByID({
        collection: 'task-series',
        id: seriesId,
        depth: 0,
        overrideAccess: true,
        req,
      })
      .catch(() => null)) as TaskSeries | null

    if (!series) {
      throw new TaskSeriesError('series_not_found', 'TaskSeries not found.', 404)
    }

    if (!series.isActive) {
      if (shouldCommit) await commitTransaction(req)
      return { created: false, task: null, reason: 'series_inactive' }
    }

    const currentCount = series.generatedCount ?? 1
    if (
      series.endType === 'count' &&
      series.occurrenceLimit &&
      currentCount >= series.occurrenceLimit
    ) {
      await payload.update({
        collection: 'task-series',
        id: series.id,
        data: { isActive: false, nextOccurrenceDate: null },
        context: { skipTaskSeriesHookValidation: true },
        overrideAccess: true,
        req,
      })
      if (shouldCommit) await commitTransaction(req)
      return { created: false, task: null, reason: 'occurrence_limit_reached' }
    }

    if (series.endType === 'date' && series.endDate) {
      const endMs = new Date(series.endDate).getTime()
      if (!Number.isNaN(endMs) && occurrenceDate.getTime() > endMs) {
        await payload.update({
          collection: 'task-series',
          id: series.id,
          data: { isActive: false, nextOccurrenceDate: null },
          context: { skipTaskSeriesHookValidation: true },
          overrideAccess: true,
          req,
        })
        if (shouldCommit) await commitTransaction(req)
        return { created: false, task: null, reason: 'end_date_reached' }
      }
    }

    // Idempotency pre-check before insert (also backed by PostgreSQL composite UNIQUE index)
    const existingOccurrence = await payload.find({
      collection: 'tasks',
      where: {
        and: [
          { 'recurrence.taskSeries': { equals: series.id } },
          { 'recurrence.occurrenceKey': { equals: occurrenceKey } },
        ],
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
    })

    if (existingOccurrence.docs.length > 0) {
      if (shouldCommit) await commitTransaction(req)
      return {
        created: false,
        task: existingOccurrence.docs[0] as Task,
        reason: 'duplicate_occurrence',
      }
    }

    const sourceTaskId = getRelationId(series.sourceTask)
    const sourceTask = sourceTaskId
      ? ((await payload
          .findByID({
            collection: 'tasks',
            id: sourceTaskId,
            depth: 0,
            overrideAccess: true,
            req,
          })
          .catch(() => null)) as Task | null)
      : null

    if (!sourceTask) {
      throw new TaskSeriesError('source_task_missing', 'Series source task no longer exists.', 404)
    }

    const initialStatusId = await resolveInitialTaskStatusId(payload, req)
    const nextSequence = currentCount + 1

    // Preserve duration from sourceTask if start & due dates were set and explicit nextDueDate not passed
    let resolvedStart = nextStartDate ?? occurrenceDate.toISOString()
    let resolvedDue = nextDueDate ?? null
    if (nextDueDate === undefined && sourceTask.startDate && sourceTask.dueDate) {
      const origStartMs = new Date(sourceTask.startDate).getTime()
      const origDueMs = new Date(sourceTask.dueDate).getTime()
      if (!Number.isNaN(origStartMs) && !Number.isNaN(origDueMs) && origDueMs >= origStartMs) {
        const durationMs = origDueMs - origStartMs
        resolvedDue = new Date(new Date(resolvedStart).getTime() + durationMs).toISOString()
      }
    } else if (nextDueDate === undefined && sourceTask.dueDate && !sourceTask.startDate) {
      resolvedDue = occurrenceDate.toISOString()
      resolvedStart = sourceTask.startDate ?? occurrenceDate.toISOString()
    }

    const uniqueSlugSuffix = `${series.id}-${nextSequence}-${Date.now().toString(36)}`
    const newTask = (await payload.create({
      collection: 'tasks',
      data: {
        title: sourceTask.title,
        slug: `${sourceTask.slug || 'task'}-${uniqueSlugSuffix}`,
        description: sourceTask.description ?? undefined,
        project: getRelationId(sourceTask.project) ? Number(getRelationId(sourceTask.project)) : undefined,
        category: getRelationId(sourceTask.category) ? Number(getRelationId(sourceTask.category)) : undefined,
        status: initialStatusId,
        type: sourceTask.type ?? 'task',
        priority: sourceTask.priority,
        assignee: getRelationId(sourceTask.assignee) ? Number(getRelationId(sourceTask.assignee)) : undefined,
        reportedTo: getRelationId(sourceTask.reportedTo) ? Number(getRelationId(sourceTask.reportedTo)) : undefined,
        createdBy: getRelationId(sourceTask.createdBy) ? Number(getRelationId(sourceTask.createdBy)) : undefined,
        team: getRelationId(sourceTask.team) ? Number(getRelationId(sourceTask.team)) : undefined,
        startDate: resolvedStart,
        dueDate: resolvedDue ?? undefined,
        completedAt: null,
        estimatedHours: sourceTask.estimatedHours ?? undefined,
        loggedHours: 0,
        order: sourceTask.order ?? 0,
        tags: extractRelationIds(sourceTask.tags),
        attachments: extractRelationIds(sourceTask.attachments),
        timeEntries: [],
        recurrence: {
          taskSeries: series.id,
          occurrenceDate: occurrenceDate.toISOString(),
          occurrenceKey,
          sequence: nextSequence,
          isGenerated: true,
        },
      },
      context: {
        skipScopeEnforcement: true,
      },
      overrideAccess: true,
      req,
    })) as Task

    // Clone subtask structure cleanly without completion state, comments, or time entries
    const subtasksRes = await payload.find({
      collection: 'tasks',
      where: {
        parentTask: {
          equals: sourceTask.id,
        },
      },
      depth: 0,
      limit: 100,
      sort: 'order',
      overrideAccess: true,
      req,
    })

    for (let idx = 0; idx < subtasksRes.docs.length; idx++) {
      const sub = subtasksRes.docs[idx] as Task
      await payload.create({
        collection: 'tasks',
        data: {
          title: sub.title,
          slug: `${sub.slug || 'subtask'}-s${nextSequence}-${idx + 1}-${Date.now().toString(36)}`,
          description: sub.description ?? undefined,
          project: getRelationId(sub.project) ? Number(getRelationId(sub.project)) : undefined,
          parentTask: newTask.id,
          category: getRelationId(sub.category) ? Number(getRelationId(sub.category)) : undefined,
          status: initialStatusId,
          type: sub.type ?? 'task',
          priority: sub.priority,
          assignee: getRelationId(sub.assignee) ? Number(getRelationId(sub.assignee)) : undefined,
          reportedTo: getRelationId(sub.reportedTo) ? Number(getRelationId(sub.reportedTo)) : undefined,
          createdBy: getRelationId(sub.createdBy) ? Number(getRelationId(sub.createdBy)) : undefined,
          team: getRelationId(sub.team) ? Number(getRelationId(sub.team)) : undefined,
          startDate: resolvedStart,
          dueDate: resolvedDue ?? undefined,
          completedAt: null,
          estimatedHours: sub.estimatedHours ?? undefined,
          loggedHours: 0,
          order: sub.order ?? idx,
          tags: extractRelationIds(sub.tags),
          attachments: extractRelationIds(sub.attachments),
          timeEntries: [],
          recurrence: {
            isGenerated: true,
          },
        },
        context: {
          skipScopeEnforcement: true,
        },
        overrideAccess: true,
        req,
      })
    }

    const reachedLimit =
      series.endType === 'count' &&
      Boolean(series.occurrenceLimit) &&
      nextSequence >= (series.occurrenceLimit ?? 0)

    await payload.update({
      collection: 'task-series',
      id: series.id,
      data: {
        generatedCount: nextSequence,
        lastGeneratedAt: new Date().toISOString(),
        isActive: reachedLimit ? false : series.isActive,
        nextOccurrenceDate: reachedLimit
          ? null
          : nextOccurrenceAfterThis
            ? nextOccurrenceAfterThis.toISOString()
            : null,
      },
      context: {
        skipTaskSeriesHookValidation: true,
      },
      overrideAccess: true,
      req,
    })

    if (shouldCommit) {
      await commitTransaction(req)
    }

    void logAuditEvent({
      req,
      userId: req.user?.id ?? getRelationId(sourceTask.createdBy),
      action: 'task-series.occurrence_generated',
      module: 'task-series',
      resourceId: String(series.id),
      details: {
        generatedTaskId: newTask.id,
        sequence: nextSequence,
        occurrenceKey,
        clonedSubtasks: subtasksRes.docs.length,
      },
    })

    return { created: true, task: newTask }
  } catch (err) {
    await killTransaction(req)

    if (isUniqueConstraintError(err)) {
      return { created: false, task: null, reason: 'duplicate_occurrence' }
    }

    throw err
  }
}

/**
 * Generates the next occurrence for a TaskSeries (supports both `scheduled` and `after-completion` series).
 */
export async function generateNextOccurrenceForSeries({
  payload,
  req,
  seriesId,
  baseCompletionDate,
}: {
  payload: Payload
  req: PayloadRequest
  seriesId: string | number
  baseCompletionDate?: Date
}): Promise<{ created: boolean; task: Task | null; reason?: string }> {
  const series = (await payload
    .findByID({
      collection: 'task-series',
      id: seriesId,
      depth: 0,
      overrideAccess: true,
      req,
    })
    .catch(() => null)) as TaskSeries | null

  if (!series) {
    throw new TaskSeriesError('series_not_found', 'TaskSeries not found.', 404)
  }

  if (!series.isActive) {
    return { created: false, task: null, reason: 'series_inactive' }
  }

  const timezone = series.timezone || 'Asia/Kolkata'

  // Determine the latest existing occurrence date for this series
  const latestRes = await payload.find({
    collection: 'tasks',
    where: {
      'recurrence.taskSeries': {
        equals: series.id,
      },
    },
    sort: '-recurrence.sequence,-recurrence.occurrenceDate',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const latestTask = latestRes.docs[0] as Task | undefined
  const afterDate =
    latestTask?.recurrence?.occurrenceDate ?? series.startDate

  if (series.repeatType === 'scheduled') {
    if (!series.recurrenceRule) {
      throw new TaskSeriesError('invalid_rrule', 'Scheduled TaskSeries is missing recurrenceRule.', 400)
    }

    const upcoming = calculateScheduledOccurrences({
      startDate: series.startDate,
      recurrenceRule: series.recurrenceRule,
      timezone,
      afterDate,
      endType: series.endType,
      endDate: series.endDate,
      occurrenceLimit: series.occurrenceLimit,
      maxResults: 2,
    })

    if (upcoming.length === 0) {
      await payload.update({
        collection: 'task-series',
        id: series.id,
        data: { isActive: false, nextOccurrenceDate: null },
        context: { skipTaskSeriesHookValidation: true },
        overrideAccess: true,
        req,
      })
      return { created: false, task: null, reason: 'no_more_occurrences' }
    }

    const targetDate = upcoming[0]
    const nextAfter = upcoming[1] ?? null
    const occurrenceKey = formatDateKeyInTimezone(targetDate, timezone)

    return generateOccurrenceForSeries({
      payload,
      req,
      seriesId: series.id,
      occurrenceDate: targetDate,
      occurrenceKey,
      nextOccurrenceAfterThis: nextAfter,
    })
  }

  // after-completion
  const completionBase = baseCompletionDate ?? new Date()
  const startShift = series.startDateShiftDays ?? 30
  const dueShift = series.dueDateShiftDays ?? 30
  const nextStartIso = addDaysToIso(completionBase, startShift)
  const nextDueIso = addDaysToIso(completionBase, dueShift)
  const nextSeq = (series.generatedCount ?? 1) + 1
  const occurrenceKey = latestTask
    ? `after:${latestTask.id}`
    : `after-seq:${nextSeq}:${formatDateKeyInTimezone(completionBase, timezone)}`

  return generateOccurrenceForSeries({
    payload,
    req,
    seriesId: series.id,
    occurrenceDate: new Date(nextStartIso),
    occurrenceKey,
    nextStartDate: nextStartIso,
    nextDueDate: nextDueIso,
    nextOccurrenceAfterThis: null,
  })
}

/**
 * Triggered when a task transitions to `completed`: generates the next occurrence if it belongs
 * to an active `after-completion` TaskSeries.
 */
export async function handleTaskCompletedRecurrence({
  payload,
  req,
  completedTask,
}: {
  payload: Payload
  req: PayloadRequest
  completedTask: Record<string, unknown>
}): Promise<{ created: boolean; task: Task | null }> {
  const recurrence = completedTask.recurrence as
    | { taskSeries?: unknown; occurrenceDate?: string | null }
    | undefined
  const seriesId = getRelationId(recurrence?.taskSeries)
  if (!seriesId) {
    return { created: false, task: null }
  }

  const series = (await payload
    .findByID({
      collection: 'task-series',
      id: seriesId,
      depth: 0,
      overrideAccess: true,
      req,
    })
    .catch(() => null)) as TaskSeries | null

  if (!series || !series.isActive || series.repeatType !== 'after-completion') {
    return { created: false, task: null }
  }

  const completedAtRaw =
    typeof completedTask.completedAt === 'string'
      ? completedTask.completedAt
      : new Date().toISOString()
  const completionDate = new Date(completedAtRaw)
  const safeCompletionDate = Number.isNaN(completionDate.getTime()) ? new Date() : completionDate

  const startShift = series.startDateShiftDays ?? 30
  const dueShift = series.dueDateShiftDays ?? 30
  const nextStartIso = addDaysToIso(safeCompletionDate, startShift)
  const nextDueIso = addDaysToIso(safeCompletionDate, dueShift)
  const occurrenceKey = `after:${String(completedTask.id)}`

  const res = await generateOccurrenceForSeries({
    payload,
    req,
    seriesId: series.id,
    occurrenceDate: new Date(nextStartIso),
    occurrenceKey,
    nextStartDate: nextStartIso,
    nextDueDate: nextDueIso,
    nextOccurrenceAfterThis: null,
  })

  return { created: res.created, task: res.task }
}

/**
 * Finds active scheduled TaskSeries whose `nextOccurrenceDate <= asOfDate` and generates due occurrences.
 */
export async function runScheduledTaskSeriesGeneration({
  payload,
  req,
  asOfDate = new Date(),
  maxPerSeries = 10,
}: {
  payload: Payload
  req: PayloadRequest
  asOfDate?: Date
  maxPerSeries?: number
}): Promise<{ processedSeries: number; createdTasks: number }> {
  const dueSeries = await payload.find({
    collection: 'task-series',
    where: {
      and: [
        { isActive: { equals: true } },
        { repeatType: { equals: 'scheduled' } },
        { nextOccurrenceDate: { less_than_equal: asOfDate.toISOString() } },
      ],
    },
    depth: 0,
    limit: 100,
    overrideAccess: true,
    req,
  })

  let createdTasks = 0

  for (const series of dueSeries.docs as TaskSeries[]) {
    if (!series.recurrenceRule) continue
    const timezone = series.timezone || 'Asia/Kolkata'

    const latestRes = await payload.find({
      collection: 'tasks',
      where: { 'recurrence.taskSeries': { equals: series.id } },
      sort: '-recurrence.sequence,-recurrence.occurrenceDate',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    })
    const afterDate =
      (latestRes.docs[0] as Task | undefined)?.recurrence?.occurrenceDate ?? series.startDate

    const dueDates = calculateScheduledOccurrences({
      startDate: series.startDate,
      recurrenceRule: series.recurrenceRule,
      timezone,
      afterDate,
      untilDate: asOfDate,
      endType: series.endType,
      endDate: series.endDate,
      occurrenceLimit: series.occurrenceLimit,
      maxResults: maxPerSeries,
    })

    for (let i = 0; i < dueDates.length; i++) {
      const targetDate = dueDates[i]
      const occurrenceKey = formatDateKeyInTimezone(targetDate, timezone)
      const following = calculateScheduledOccurrences({
        startDate: series.startDate,
        recurrenceRule: series.recurrenceRule,
        timezone,
        afterDate: targetDate,
        endType: series.endType,
        endDate: series.endDate,
        occurrenceLimit: series.occurrenceLimit,
        maxResults: 1,
      })

      const res = await generateOccurrenceForSeries({
        payload,
        req,
        seriesId: series.id,
        occurrenceDate: targetDate,
        occurrenceKey,
        nextOccurrenceAfterThis: following[0] ?? null,
      })

      if (res.created) {
        createdTasks += 1
      }
    }
  }

  return {
    processedSeries: dueSeries.docs.length,
    createdTasks,
  }
}
