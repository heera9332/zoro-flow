import type { Payload, PayloadRequest } from 'payload'
import type { User } from '@/payload-types'
import { getRelationId } from '../access/rbac'

export const NOTIFICATION_EMAIL_QUEUE = 'notification-emails'

export type NotificationType =
  | 'task_assigned'
  | 'task_status_changed'
  | 'mention'
  | 'task_completed'
  | 'comment_reply'
  | 'due_date_reminder'
  | 'project_invitation'
  | 'project_updated'
  | 'team_membership'
  | 'team_updated'
  | 'new_joinee'
  | 'system'

export type NotificationChannel = 'inApp' | 'email'

export type AccountAndSecurityPreferences = NonNullable<User['accountAndSecurity']>
export type ProjectsPreferences = NonNullable<User['projects']>
export type IssuesAndTasksPreferences = NonNullable<User['issuesAndTasks']>
export type CommentsAndMentionsPreferences = NonNullable<User['commentsAndMentions']>
export type AssignmentsPreferences = NonNullable<User['assignments']>
export type ActivityAndUpdatesPreferences = NonNullable<User['activityAndUpdates']>
export type ApprovalsPreferences = NonNullable<User['approvals']>
export type DeadlinesAndRemindersPreferences = NonNullable<User['deadlinesAndReminders']>
export type BillingAndPaymentsPreferences = NonNullable<User['billingAndPayments']>
export type SystemAndInfrastructurePreferences = NonNullable<User['systemAndInfrastructure']>
export type ProductUpdatesPreferences = NonNullable<User['productUpdates']>
export type MarketingPreferences = NonNullable<User['marketing']>

export type ChannelPreference = NonNullable<AccountAndSecurityPreferences['loginAlerts']>

export type UserNotificationPreferences = Partial<
  Pick<
    User,
    | 'accountAndSecurity'
    | 'projects'
    | 'issuesAndTasks'
    | 'commentsAndMentions'
    | 'assignments'
    | 'activityAndUpdates'
    | 'approvals'
    | 'deadlinesAndReminders'
    | 'billingAndPayments'
    | 'systemAndInfrastructure'
    | 'productUpdates'
    | 'marketing'
  >
> & {
  // Backwards compatibility channels
  inApp?: Record<string, boolean>
  email?: Record<string, boolean>
}

/**
 * Mapping of event types to their corresponding category and setting key(s)
 */
export const NOTIFICATION_EVENT_TARGETS: Record<
  NotificationType,
  Array<{ category: string; key: string }>
> = {
  task_assigned: [
    { category: 'issuesAndTasks', key: 'assignedToMe' },
    { category: 'assignments', key: 'assigned' },
  ],
  task_status_changed: [
    { category: 'issuesAndTasks', key: 'statusChanged' },
  ],
  mention: [
    { category: 'commentsAndMentions', key: 'mentions' },
    { category: 'issuesAndTasks', key: 'mentionedMe' },
  ],
  task_completed: [
    { category: 'issuesAndTasks', key: 'statusChanged' },
  ],
  comment_reply: [
    { category: 'commentsAndMentions', key: 'replies' },
  ],
  due_date_reminder: [
    { category: 'deadlinesAndReminders', key: 'dueDates' },
  ],
  project_invitation: [
    { category: 'projects', key: 'projectInvitations' },
  ],
  project_updated: [
    { category: 'projects', key: 'projectUpdates' },
    { category: 'projects', key: 'membershipChanges' },
  ],
  team_membership: [
    { category: 'projects', key: 'membershipChanges' },
    { category: 'assignments', key: 'assigned' },
  ],
  team_updated: [
    { category: 'projects', key: 'projectUpdates' },
  ],
  new_joinee: [
    { category: 'activityAndUpdates', key: 'newJoinees' },
    { category: 'projects', key: 'membershipChanges' },
  ],
  system: [
    { category: 'systemAndInfrastructure', key: 'systemAlerts' },
  ],
}

/**
 * Checks whether a notification of a given type and channel is enabled for a user.
 * Default is true if preferences or specific settings are not explicitly set to false.
 */
export function isNotificationEnabled(
  user: any,
  type: NotificationType,
  channel: NotificationChannel = 'inApp'
): boolean {
  if (!user) return true
  const prefs = user.notificationPreferences
  if (!prefs) return true

  // 1. Check categorized preferences: prefs[category][key][channel]
  const targets = NOTIFICATION_EVENT_TARGETS[type]
  if (targets && targets.length > 0) {
    for (const target of targets) {
      const cat = prefs[target.category]
      if (cat && cat[target.key]) {
        const val = cat[target.key][channel]
        if (typeof val === 'boolean') {
          return val
        }
      }
    }
  }

  // 2. Legacy / flat channel support: prefs[channel][legacyKey]
  const legacyMap: Record<NotificationType, string> = {
    task_assigned: 'taskAssigned',
    task_status_changed: 'taskStatusChanged',
    mention: 'mention',
    task_completed: 'taskCompleted',
    comment_reply: 'commentReply',
    due_date_reminder: 'dueDateReminder',
    project_invitation: 'projectInvitation',
    project_updated: 'projectUpdated',
    team_membership: 'teamMembership',
    team_updated: 'teamUpdated',
    new_joinee: 'newJoinee',
    system: 'system',
  }
  const legacyKey = legacyMap[type]
  if (legacyKey) {
    if (prefs[channel] && typeof prefs[channel][legacyKey] === 'boolean') {
      return prefs[channel][legacyKey]
    }
    if (prefs[legacyKey] && typeof prefs[legacyKey][channel] === 'boolean') {
      return prefs[legacyKey][channel]
    }
    if (typeof prefs[legacyKey] === 'boolean') {
      return prefs[legacyKey]
    }
  }

  return true
}

/**
 * Checks whether a specific category preference is enabled for a given channel.
 */
export function isPreferenceEnabled(
  user: any,
  category: keyof UserNotificationPreferences,
  preferenceKey: string,
  channel: NotificationChannel = 'inApp'
): boolean {
  if (!user) return true
  const prefs = user.notificationPreferences
  if (!prefs) return true

  const cat = (prefs as any)[category]
  if (cat && cat[preferenceKey]) {
    const val = cat[preferenceKey][channel]
    if (typeof val === 'boolean') {
      return val
    }
  }

  return true
}

export type CreateNotificationOptions = {
  recipientId: string | number
  recipientUser?: any
  senderId?: string | number | null
  type: NotificationType
  channel?: NotificationChannel
  title: string
  message?: string
  link?: string
  taskId?: string | number | null
  projectId?: string | number | null
  teamId?: string | number | null
  commentId?: string | number | null
  categoryId?: string | number | null
  templateId?: string | number | null
}

/**
 * Interpolates dynamic variables into notification templates using {{variableName}} syntax.
 */
export function renderNotificationTemplate(
  template: string,
  variables: Record<string, string | number | boolean | null | undefined>
): string {
  if (!template) return ''
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const val = variables[key]
    return val !== undefined && val !== null ? String(val) : ''
  })
}

function resolveNotificationOrigin(req?: PayloadRequest): string | undefined {
  const forwardedHost = req?.headers?.get?.('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || req?.headers?.get?.('host')?.trim()
  const forwardedProto = req?.headers?.get?.('x-forwarded-proto')?.split(',')[0]?.trim()

  if (host) {
    const proto =
      forwardedProto ||
      (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
  }

  if (req?.url) {
    try {
      return new URL(req.url).origin
    } catch {
      // fall through
    }
  }

  const siteUrl = process.env.SITE_URL?.trim()
  return siteUrl ? siteUrl.replace(/\/+$/, '') : undefined
}

/**
 * Queues a notification email job onto Payload's `notification-emails` queue.
 * Always fail-safe: logs warning/error on failure without interrupting caller workflows.
 */
export async function queueNotificationEmail(
  payload: Payload,
  options: {
    recipientId: string | number
    recipientEmail?: string | null
    recipientName?: string | null
    type: NotificationType
    title: string
    message?: string | null
    link?: string | null
    templateId?: string | number | null
    notificationId?: string | number | null
  },
  req?: PayloadRequest
): Promise<void> {
  try {
    if (!payload?.jobs?.queue) {
      return
    }

    // Detach transactionID so job queueing does not depend on parent transaction state
    const queueReq = req
      ? ({
          ...req,
          transactionID: undefined,
        } as PayloadRequest)
      : undefined

    await payload.jobs.queue({
      task: 'sendNotificationEmail',
      input: {
        recipientId: String(options.recipientId),
        recipientEmail: options.recipientEmail ?? undefined,
        recipientName: options.recipientName ?? undefined,
        type: options.type,
        title: options.title,
        message: options.message ?? undefined,
        link: options.link ?? undefined,
        templateId:
          options.templateId !== undefined && options.templateId !== null
            ? String(options.templateId)
            : undefined,
        notificationId:
          options.notificationId !== undefined && options.notificationId !== null
            ? String(options.notificationId)
            : undefined,
        origin: resolveNotificationOrigin(req),
      },
      queue: NOTIFICATION_EMAIL_QUEUE,
      overrideAccess: true,
      ...(queueReq ? { req: queueReq } : {}),
    })
  } catch (error) {
    console.error('Failed to queue notification email job:', error)
  }
}

/**
 * Processes pending jobs in the `notification-emails` queue.
 * Useful for test suites, manual worker triggers, and cron handlers.
 */
export async function processNotificationEmailJobs(
  payload: Payload,
  options?: { limit?: number }
): Promise<unknown> {
  if (!payload?.jobs?.run) {
    return null
  }

  let remaining = true
  let lastResult: unknown = null

  while (remaining) {
    const result = (await payload.jobs.run({
      queue: NOTIFICATION_EMAIL_QUEUE,
      limit: options?.limit ?? 50,
      overrideAccess: true,
    })) as
      | {
          noJobsRemaining?: boolean
          remainingJobsFromQueried?: number
          jobStatus?: Record<string, unknown>
        }
      | undefined

    lastResult = result
    const processedCount = Object.keys(result?.jobStatus || {}).length
    if (!result || processedCount === 0 || result.noJobsRemaining) {
      remaining = false
    }
  }

  return lastResult
}

/**
 * Creates an in-app notification and/or queues an email notification via Payload's job queue
 * with validation, self-notification suppression, and user notification preference enforcement.
 *
 * Always safe: fails silently or logs warning if creation fails to prevent interrupting core business logic.
 */
export async function createNotification(
  payload: Payload,
  options: CreateNotificationOptions,
  req?: PayloadRequest
): Promise<string | number | null> {
  try {
    const recipient = getRelationId(options.recipientId)
    const sender = options.senderId ? getRelationId(options.senderId) : null

    if (!recipient) {
      return null
    }

    // Suppress self-notifications (e.g. self-assigned task or self-mention)
    if (sender !== null && sender !== undefined && String(recipient) === String(sender)) {
      return null
    }

    // Resolve recipient user to check status and notification preferences
    let recipientUser = options.recipientUser
    if (!recipientUser) {
      try {
        recipientUser = await payload.findByID({
          collection: 'users',
          id: recipient,
          depth: 0,
          overrideAccess: true,
          req,
        })
      } catch {
        recipientUser = null
      }
    }

    // If recipient user does not exist or is inactive/suspended, suppress notification
    if (!recipientUser || (recipientUser.status && recipientUser.status !== 'active')) {
      return null
    }

    const checkInApp = options.channel !== 'email'
    const checkEmail = options.channel !== 'inApp'

    const shouldCreateInApp = checkInApp && isNotificationEnabled(recipientUser, options.type, 'inApp')
    const shouldSendEmail = checkEmail && isNotificationEnabled(recipientUser, options.type, 'email')

    let createdId: string | number | null = null

    if (shouldCreateInApp) {
      const created = await payload.create({
        collection: 'notifications',
        data: {
          recipient: recipient as any,
          sender: sender ? (sender as any) : undefined,
          type: options.type,
          title: options.title,
          message: options.message,
          link: options.link,
          task: options.taskId ? (getRelationId(options.taskId) as any) : undefined,
          project: options.projectId ? (getRelationId(options.projectId) as any) : undefined,
          team: options.teamId ? (getRelationId(options.teamId) as any) : undefined,
          comment: options.commentId ? (getRelationId(options.commentId) as any) : undefined,
          category: options.categoryId ? (getRelationId(options.categoryId) as any) : undefined,
          template: options.templateId ? (getRelationId(options.templateId) as any) : undefined,
          read: false,
        },
        overrideAccess: true, // System-level creation
        req,
      })
      createdId = created.id
    }

    if (shouldSendEmail && recipientUser.email) {
      await queueNotificationEmail(
        payload,
        {
          recipientId: recipient,
          recipientEmail: recipientUser.email,
          recipientName: recipientUser.displayName || recipientUser.email,
          type: options.type,
          title: options.title,
          message: options.message,
          link: options.link,
          templateId: options.templateId ? getRelationId(options.templateId) : undefined,
          notificationId: createdId,
        },
        req
      )
    }

    return createdId
  } catch (error) {
    console.error('Failed to create notification:', error)
    return null
  }
}

/**
 * Creates multiple notifications in bulk (e.g. for multi-user mentions).
 */
export async function createBulkNotifications(
  payload: Payload,
  notifications: CreateNotificationOptions[],
  req?: PayloadRequest
): Promise<Array<string | number>> {
  const ids: Array<string | number> = []
  for (const opt of notifications) {
    const id = await createNotification(payload, opt, req)
    if (id !== null) {
      ids.push(id)
    }
  }
  return ids
}
