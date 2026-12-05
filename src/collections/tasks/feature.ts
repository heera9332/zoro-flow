import type { PayloadRequest } from 'payload'
import { getRelationId, hasPermission, resolvePermission } from '@/access/rbac'
import { extractMentionsFromLexical } from '@/fields/defaultLexical'
import { createBulkNotifications, createNotification } from '@/services/notificationService'

interface TimeEntryInput {
  hours?: number | string | null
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
  if (operation === 'update' && originalDoc) {
    const isCompleting = data.status === 'completed' && originalDoc.status !== 'completed'
    const isReopening =
      originalDoc.status === 'completed' && data.status && data.status !== 'completed'

    if (isCompleting || isReopening) {
      const canComplete = await hasPermission(req, 'tasks.complete')
      if (!canComplete) {
        throw new Error('You do not have permission to change task completion status')
      }
    }
  } else if (operation === 'create' && data.status === 'completed') {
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
 * Dispatches in-app notifications for task assignment, completion, and @mentions.
 */
export async function dispatchTaskNotifications({
  doc,
  req,
  operation,
  previousDoc,
}: {
  doc: Record<string, unknown> & { id: string | number; title?: string; status?: string; priority?: string }
  req: PayloadRequest
  operation: 'create' | 'update'
  previousDoc?: Record<string, unknown> & { status?: string }
}): Promise<void> {
  const currentAssignee = getRelationId(doc.assignee)
  const previousAssignee = previousDoc ? getRelationId(previousDoc.assignee) : undefined
  const creatorId = getRelationId(doc.createdBy)
  const projectId = getRelationId(doc.project)
  const actorId = req.user?.id

  // a) Task assigned / reassigned notification
  if (currentAssignee) {
    const isNewAssignment =
      operation === 'create' ||
      (previousAssignee !== undefined && String(previousAssignee) !== String(currentAssignee))

    if (isNewAssignment) {
      await createNotification(
        req.payload,
        {
          recipientId: currentAssignee,
          senderId: actorId,
          type: 'task_assigned',
          title: `You were assigned to task: "${doc.title}"`,
          message: `Status: ${doc.status} | Priority: ${doc.priority}`,
          link: `/admin/collections/tasks/${doc.id}`,
          taskId: doc.id,
          projectId,
        },
        req
      )
    }
  }

  // b) Task completed notification
  if (
    operation === 'update' &&
    doc.status === 'completed' &&
    previousDoc?.status !== 'completed' &&
    creatorId
  ) {
    await createNotification(
      req.payload,
      {
        recipientId: creatorId,
        senderId: actorId,
        type: 'task_completed',
        title: `Task completed: "${doc.title}"`,
        message: 'Task created by you was marked as completed.',
        link: `/admin/collections/tasks/${doc.id}`,
        taskId: doc.id,
        projectId,
      },
      req
    )
  }

  // c) User mentions in task description
  if (doc.description) {
    const mentionedUserIds = extractMentionsFromLexical(doc.description)
    if (mentionedUserIds.length) {
      const notifications = mentionedUserIds.map((userId) => ({
        recipientId: userId,
        senderId: actorId,
        type: 'mention' as const,
        title: `You were mentioned in task: "${doc.title}"`,
        message: 'Mentioned in task description.',
        link: `/admin/collections/tasks/${doc.id}`,
        taskId: doc.id,
        projectId,
      }))
      await createBulkNotifications(req.payload, notifications, req)
    }
  }
}
