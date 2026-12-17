import type { PayloadRequest } from 'payload'
import { getRelationId, hasPermission, resolvePermission } from '@/access/rbac'
import { extractMentionsFromLexical } from '@/fields/defaultLexical'
import {
  createBulkNotifications,
  type CreateNotificationOptions,
} from '@/services/notificationService'

interface TimeEntryInput {
  hours?: number | string | null
}

export interface ResolvedTaskStatusInfo {
  id: string | number
  slug: string
  name: string
}

/**
 * Resolves a task status relationship ID, populated doc, or status slug into `{ id, slug, name }`.
 */
export async function resolveTaskStatusInfo(
  payload: PayloadRequest['payload'],
  value: unknown
): Promise<ResolvedTaskStatusInfo | null> {
  if (value === undefined || value === null || value === '') return null

  if (typeof value === 'object' && 'id' in value) {
    const obj = value as { id: string | number; slug?: string; name?: string }
    if (typeof obj.slug === 'string' && obj.slug) {
      return {
        id: obj.id,
        slug: obj.slug,
        name: obj.name || obj.slug,
      }
    }
    const found = await payload
      .findByID({
        collection: 'task-statuses',
        id: obj.id,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)
    if (!found) return null
    return {
      id: found.id,
      slug: found.slug,
      name: found.name,
    }
  }

  const isNumericId =
    typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value.trim()))

  if (isNumericId) {
    const idValue = typeof value === 'number' ? value : Number(value.trim())
    const found = await payload
      .findByID({
        collection: 'task-statuses',
        id: idValue,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)
    if (!found) return null
    return {
      id: found.id,
      slug: found.slug,
      name: found.name,
    }
  }

  if (typeof value === 'string') {
    const slug = value.trim()
    const res = await payload.find({
      collection: 'task-statuses',
      where: {
        slug: {
          equals: slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })
    const doc = res.docs[0]
    if (!doc) return null
    return {
      id: doc.id,
      slug: doc.slug,
      name: doc.name,
    }
  }

  return null
}

/**
 * Sums time entry hours rounded to 2 decimal places.
 */
export function calculateLoggedHours(timeEntries: TimeEntryInput[]): number {
  const total = timeEntries.reduce((sum, entry) => {
    const h = Number(entry?.hours) || 0
    return sum + h
  }, 0)
  return Math.round(total * 100) / 100
}

/**
 * Validates creator immutability, assignment/completion permissions, and team scope.
 */
export async function validateTaskPermissionsAndScope({
  data,
  req,
  operation,
  originalDoc,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
  operation: 'create' | 'update'
  originalDoc?: Record<string, unknown>
}): Promise<void> {
  if (!req.user) return

  // 1. Prevent changing task creator (createdBy) on update
  if (operation === 'update' && originalDoc && 'createdBy' in data) {
    const originalCreatedBy = getRelationId(originalDoc.createdBy)
    const newCreatedBy = getRelationId(data.createdBy)
    if (
      newCreatedBy !== undefined &&
      originalCreatedBy !== undefined &&
      String(newCreatedBy) !== String(originalCreatedBy)
    ) {
      throw new Error('Task creator cannot be changed')
    }
  }

  // 2. Enforce tasks.assign permission when assigning to someone else or reassigning
  const userId = req.user.id
  if (operation === 'create') {
    const assigneeId = getRelationId(data.assignee)
    if (assigneeId !== undefined && String(assigneeId) !== String(userId)) {
      const canAssign = await hasPermission(req, 'tasks.assign')
      if (!canAssign) {
        throw new Error('You do not have permission to assign tasks to other users')
      }
    }
  } else if (operation === 'update' && originalDoc) {
    const oldAssigneeId = getRelationId(originalDoc.assignee)
    const newAssigneeId = getRelationId(data.assignee)
    const assigneeChanged =
      'assignee' in data && String(newAssigneeId ?? '') !== String(oldAssigneeId ?? '')

    if (assigneeChanged) {
      const canAssign = await hasPermission(req, 'tasks.assign')
      if (!canAssign) {
        throw new Error('You do not have permission to assign or reassign tasks')
      }
    }
  }

  // 3. Enforce tasks.complete permission when completing or reopening
  const nextStatusInfo = 'status' in data ? await resolveTaskStatusInfo(req.payload, data.status) : null
  const prevStatusInfo =
    operation === 'update' && originalDoc
      ? await resolveTaskStatusInfo(req.payload, originalDoc.status)
      : null

  if (operation === 'update' && originalDoc) {
    const isCompleting =
      nextStatusInfo?.slug === 'completed' && prevStatusInfo?.slug !== 'completed'
    const isReopening =
      prevStatusInfo?.slug === 'completed' &&
      Boolean(nextStatusInfo?.slug) &&
      nextStatusInfo?.slug !== 'completed'

    if (isCompleting || isReopening) {
      const canComplete = await hasPermission(req, 'tasks.complete')
      if (!canComplete) {
        throw new Error('You do not have permission to change task completion status')
      }
    }
  } else if (operation === 'create' && nextStatusInfo?.slug === 'completed') {
    const canComplete = await hasPermission(req, 'tasks.complete')
    if (!canComplete) {
      throw new Error('You do not have permission to create tasks directly in completed status')
    }
  }

  // 4. Validate team assignment does not violate user scope
  const scope = await resolvePermission(
    req,
    operation === 'create' ? 'tasks.create' : 'tasks.update'
  )
  if (scope === 'team' && data.team) {
    const userDoc = await req.payload.findByID({
      collection: 'users',
      id: userId,
      depth: 0,
      overrideAccess: true,
    })
    const userTeamIds = (userDoc?.teams || [])
      .map(getRelationId)
      .filter((id): id is string | number => id !== undefined && id !== null)
      .map(String)

    const targetTeamId = String(getRelationId(data.team))
    if (!userTeamIds.includes(targetTeamId)) {
      throw new Error('You cannot assign tasks to a team you are not a member of')
    }
  }
}

/**
 * Dispatches in-app and email notifications for task assignment (assignee & reportedTo),
 * status changes, completion, and @mentions.
 */
export async function dispatchTaskNotifications({
  doc,
  req,
  operation,
  previousDoc,
}: {
  doc: Record<string, unknown> & { id: string | number; title?: string; status?: unknown; priority?: string }
  req: PayloadRequest
  operation: 'create' | 'update'
  previousDoc?: Record<string, unknown> & { status?: unknown }
}): Promise<void> {
  const currentAssignee = getRelationId(doc.assignee)
  const previousAssignee = previousDoc ? getRelationId(previousDoc.assignee) : undefined
  const currentReportedTo = getRelationId(doc.reportedTo)
  const previousReportedTo = previousDoc ? getRelationId(previousDoc.reportedTo) : undefined
  const creatorId = getRelationId(doc.createdBy)
  const projectId = getRelationId(doc.project)
  const actorId = req.user?.id
  const taskLink = `/admin/collections/tasks/${doc.id}`

  const currentStatus = await resolveTaskStatusInfo(req.payload, doc.status)
  const previousStatus = previousDoc
    ? await resolveTaskStatusInfo(req.payload, previousDoc.status)
    : null

  const statusLabel = currentStatus?.name || currentStatus?.slug || String(doc.status || '')
  const notifications: CreateNotificationOptions[] = []
  const assignmentNotifiedUsers = new Set<string>()

  // a) Task assigned / reassigned notification (assignee & reportedTo)
  const assigneeChanged =
    Boolean(currentAssignee) &&
    (operation === 'create' || String(previousAssignee ?? '') !== String(currentAssignee))

  if (assigneeChanged && currentAssignee) {
    assignmentNotifiedUsers.add(String(currentAssignee))
    notifications.push({
      recipientId: currentAssignee,
      senderId: actorId,
      type: 'task_assigned',
      title: `You were assigned to task: "${doc.title}"`,
      message: `Status: ${statusLabel} | Priority: ${doc.priority}`,
      link: taskLink,
      taskId: doc.id,
      projectId,
    })
  }

  const reportedToChanged =
    Boolean(currentReportedTo) &&
    (operation === 'create' || String(previousReportedTo ?? '') !== String(currentReportedTo))

  if (
    reportedToChanged &&
    currentReportedTo &&
    !assignmentNotifiedUsers.has(String(currentReportedTo))
  ) {
    assignmentNotifiedUsers.add(String(currentReportedTo))
    notifications.push({
      recipientId: currentReportedTo,
      senderId: actorId,
      type: 'task_assigned',
      title: `You were set as Reported To on task: "${doc.title}"`,
      message: `Status: ${statusLabel} | Priority: ${doc.priority}`,
      link: taskLink,
      taskId: doc.id,
      projectId,
    })
  }

  // b) Task completion & status change notifications
  const isCompletedTransition =
    operation === 'update' &&
    currentStatus?.slug === 'completed' &&
    previousStatus?.slug !== 'completed'

  if (isCompletedTransition) {
    const completionNotifiedUsers = new Set<string>()
    const completionRecipients: Array<{ id: string | number | undefined; message: string }> = [
      { id: creatorId, message: 'Task created by you was marked as completed.' },
      { id: currentReportedTo, message: 'A task reported to you was marked as completed.' },
      { id: currentAssignee, message: 'A task assigned to you was marked as completed.' },
    ]

    for (const target of completionRecipients) {
      if (!target.id) continue
      const key = String(target.id)
      if (completionNotifiedUsers.has(key)) continue
      completionNotifiedUsers.add(key)

      notifications.push({
        recipientId: target.id,
        senderId: actorId,
        type: 'task_completed',
        title: `Task completed: "${doc.title}"`,
        message: target.message,
        link: taskLink,
        taskId: doc.id,
        projectId,
      })
    }
  } else if (operation === 'update' && previousDoc) {
    const prevStatusKey = String(previousStatus?.id ?? getRelationId(previousDoc.status) ?? '')
    const currStatusKey = String(currentStatus?.id ?? getRelationId(doc.status) ?? '')

    if (prevStatusKey !== currStatusKey) {
      const oldStatusLabel =
        previousStatus?.name ||
        previousStatus?.slug ||
        String(getRelationId(previousDoc.status) ?? 'Unknown')
      const newStatusLabel =
        currentStatus?.name || currentStatus?.slug || String(getRelationId(doc.status) ?? 'Unknown')
      const statusChangeNotifiedUsers = new Set<string>()

      for (const recipientId of [currentAssignee, currentReportedTo]) {
        if (!recipientId) continue
        const key = String(recipientId)
        if (statusChangeNotifiedUsers.has(key) || assignmentNotifiedUsers.has(key)) continue
        statusChangeNotifiedUsers.add(key)

        notifications.push({
          recipientId,
          senderId: actorId,
          type: 'task_status_changed',
          title: `Task status changed: "${doc.title}"`,
          message: `Status changed from "${oldStatusLabel}" to "${newStatusLabel}" | Priority: ${doc.priority}`,
          link: taskLink,
          taskId: doc.id,
          projectId,
        })
      }
    }
  }

  // c) User mentions in task description (only newly mentioned users on update)
  if (doc.description) {
    const currentMentions = extractMentionsFromLexical(doc.description)
    const previousMentions = previousDoc?.description
      ? new Set(extractMentionsFromLexical(previousDoc.description).map(String))
      : new Set<string>()

    for (const userId of currentMentions) {
      if (operation === 'create' || !previousMentions.has(String(userId))) {
        notifications.push({
          recipientId: userId,
          senderId: actorId,
          type: 'mention',
          title: `You were mentioned in task: "${doc.title}"`,
          message: 'Mentioned in task description.',
          link: taskLink,
          taskId: doc.id,
          projectId,
        })
      }
    }
  }

  if (notifications.length > 0) {
    await createBulkNotifications(req.payload, notifications, req)
  }
}
