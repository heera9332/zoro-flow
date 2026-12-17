import type { PayloadRequest } from 'payload'
import { getRelationId, hasPermission } from '@/access/rbac'
import { extractMentionsFromLexical } from '@/fields/defaultLexical'
import {
  createBulkNotifications,
  type CreateNotificationOptions,
} from '@/services/notificationService'

function extractRelationIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  return values
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)
}

/**
 * Ensures reassigning project owner or members on update requires `projects.assign`.
 */
export async function validateProjectAssignment({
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
  if (operation !== 'update' || !originalDoc) return

  const ownerChanged =
    'owner' in data &&
    getRelationId(data.owner) !== undefined &&
    String(getRelationId(data.owner)) !== String(getRelationId(originalDoc.owner))

  const membersChanged =
    'members' in data &&
    JSON.stringify(data.members ?? []) !== JSON.stringify(originalDoc.members ?? [])

  if (ownerChanged || membersChanged) {
    const canAssign = await hasPermission(req, 'projects.assign')
    if (!canAssign) {
      throw new Error('You do not have permission to assign or reassign projects')
    }
  }
}

/**
 * Dispatches in-app notifications for project ownership, membership, status/priority/team updates, and description @mentions.
 */
export async function dispatchProjectNotifications({
  doc,
  req,
  operation,
  previousDoc,
}: {
  doc: Record<string, unknown> & {
    id: string | number
    title?: string
    status?: string
    priority?: string
  }
  req: PayloadRequest
  operation: 'create' | 'update'
  previousDoc?: Record<string, unknown> & {
    status?: string
    priority?: string
  }
}): Promise<void> {
  const actorId = req.user?.id
  const projectLink = `/admin/collections/projects/${doc.id}`
  const projectTitle = doc.title || `Project #${doc.id}`
  const notifications: CreateNotificationOptions[] = []
  const notifiedProjectChangeUsers = new Set<string>()

  const currentOwner = getRelationId(doc.owner)
  const previousOwner = previousDoc ? getRelationId(previousDoc.owner) : undefined
  const ownerAssigned =
    Boolean(currentOwner) &&
    (operation === 'create' || String(previousOwner ?? '') !== String(currentOwner))

  if (ownerAssigned && currentOwner) {
    notifiedProjectChangeUsers.add(String(currentOwner))
    notifications.push({
      recipientId: currentOwner,
      senderId: actorId,
      type: 'project_invitation',
      title: `You were assigned as owner of project: "${projectTitle}"`,
      message: `Status: ${doc.status || 'planning'} | Priority: ${doc.priority || 'medium'}`,
      link: projectLink,
      projectId: doc.id,
    })
  }

  const currentMemberIds = extractRelationIds(doc.members)
  const previousMemberIds = previousDoc ? extractRelationIds(previousDoc.members) : []
  const prevMemberSet = new Set(previousMemberIds.map(String))
  const currMemberSet = new Set(currentMemberIds.map(String))

  // Newly added project members
  for (const memberId of currentMemberIds) {
    const key = String(memberId)
    if (!prevMemberSet.has(key) && !notifiedProjectChangeUsers.has(key)) {
      notifiedProjectChangeUsers.add(key)
      notifications.push({
        recipientId: memberId,
        senderId: actorId,
        type: 'project_invitation',
        title: `You were added to project: "${projectTitle}"`,
        message: `Status: ${doc.status || 'planning'} | Priority: ${doc.priority || 'medium'}`,
        link: projectLink,
        projectId: doc.id,
      })
    }
  }

  // Removed project members on update
  if (operation === 'update') {
    for (const prevMemberId of previousMemberIds) {
      const key = String(prevMemberId)
      if (!currMemberSet.has(key) && !notifiedProjectChangeUsers.has(key)) {
        notifiedProjectChangeUsers.add(key)
        notifications.push({
          recipientId: prevMemberId,
          senderId: actorId,
          type: 'project_updated',
          title: `You were removed from project: "${projectTitle}"`,
          message: `Your membership in "${projectTitle}" was updated.`,
          link: projectLink,
          projectId: doc.id,
        })
      }
    }

    // Status, priority, or team change notifications to existing stakeholders
    const statusChanged = previousDoc?.status !== doc.status
    const priorityChanged = previousDoc?.priority !== doc.priority
    const teamChanged =
      String(getRelationId(previousDoc?.team) ?? '') !== String(getRelationId(doc.team) ?? '')

    if (statusChanged || priorityChanged || teamChanged) {
      const changes: string[] = []
      if (statusChanged) {
        changes.push(
          previousDoc?.status
            ? `Status: ${previousDoc.status} -> ${doc.status}`
            : `Status: ${doc.status}`
        )
      }
      if (priorityChanged) changes.push(`Priority: ${doc.priority}`)
      if (teamChanged) changes.push('Team updated')

      const notificationTitle =
        statusChanged && !priorityChanged && !teamChanged
          ? `Project status changed: "${projectTitle}"`
          : `Project updated: "${projectTitle}"`

      const stakeholders: Array<string | number> = [
        ...(currentOwner ? [currentOwner] : []),
        ...currentMemberIds,
      ]

      for (const recipientId of stakeholders) {
        const key = String(recipientId)
        if (!notifiedProjectChangeUsers.has(key)) {
          notifiedProjectChangeUsers.add(key)
          notifications.push({
            recipientId,
            senderId: actorId,
            type: 'project_updated',
            title: notificationTitle,
            message: changes.join(' | '),
            link: projectLink,
            projectId: doc.id,
          })
        }
      }
    }
  }

  // Rich-text @mentions in project description (only newly mentioned users on update)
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
          title: `You were mentioned in project: "${projectTitle}"`,
          message: 'Mentioned in project description.',
          link: projectLink,
          projectId: doc.id,
        })
      }
    }
  }

  if (notifications.length > 0) {
    await createBulkNotifications(req.payload, notifications, req)
  }
}
