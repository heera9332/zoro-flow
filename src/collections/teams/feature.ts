import type { CollectionConfig, PayloadRequest } from 'payload'
import { getRelationId } from '@/access/rbac'
import {
  createBulkNotifications,
  type CreateNotificationOptions,
} from '@/services/notificationService'

/**
 * Teams collection feature helpers and custom endpoints.
 */
export const teamsEndpoints: NonNullable<CollectionConfig['endpoints']> = []

/**
 * Dispatches in-app notifications for team manager assignments and team status updates.
 */
export async function dispatchTeamNotifications({
  doc,
  req,
  operation,
  previousDoc,
}: {
  doc: Record<string, unknown> & {
    id: string | number
    name?: string
    status?: string
  }
  req: PayloadRequest
  operation: 'create' | 'update'
  previousDoc?: Record<string, unknown> & {
    status?: string
  }
}): Promise<void> {
  const actorId = req.user?.id
  const teamName = doc.name || `Team #${doc.id}`
  const teamLink = `/admin/collections/teams/${doc.id}`
  const notifications: CreateNotificationOptions[] = []
  const notifiedUsers = new Set<string>()

  const currentManager = getRelationId(doc.manager)
  const previousManager = previousDoc ? getRelationId(previousDoc.manager) : undefined
  const managerChanged =
    operation === 'create'
      ? Boolean(currentManager)
      : String(previousManager ?? '') !== String(currentManager ?? '')

  if (managerChanged) {
    if (currentManager) {
      notifiedUsers.add(String(currentManager))
      notifications.push({
        recipientId: currentManager,
        senderId: actorId,
        type: 'team_membership',
        title: `You were assigned as manager of team: "${teamName}"`,
        message: `Team status: ${doc.status || 'active'}`,
        link: teamLink,
        teamId: doc.id,
      })
    }

    if (operation === 'update' && previousManager) {
      notifiedUsers.add(String(previousManager))
      notifications.push({
        recipientId: previousManager,
        senderId: actorId,
        type: 'team_updated',
        title: `You are no longer manager of team: "${teamName}"`,
        message: `Team manager assignment for "${teamName}" was updated.`,
        link: teamLink,
        teamId: doc.id,
      })
    }
  }

  if (operation === 'update' && previousDoc?.status !== doc.status) {
    const teamMembers = await req.payload.find({
      collection: 'users',
      where: {
        and: [{ teams: { in: [doc.id] } }, { status: { equals: 'active' } }],
      },
      depth: 0,
      limit: 200,
      overrideAccess: true,
      req,
    })

    for (const member of teamMembers.docs) {
      const key = String(member.id)
      if (!notifiedUsers.has(key)) {
        notifiedUsers.add(key)
        notifications.push({
          recipientId: member.id,
          recipientUser: member,
          senderId: actorId,
          type: 'team_updated',
          title: `Team updated: "${teamName}"`,
          message: `Status changed to ${doc.status}.`,
          link: teamLink,
          teamId: doc.id,
        })
      }
    }

    if (currentManager && !notifiedUsers.has(String(currentManager))) {
      notifiedUsers.add(String(currentManager))
      notifications.push({
        recipientId: currentManager,
        senderId: actorId,
        type: 'team_updated',
        title: `Team updated: "${teamName}"`,
        message: `Status changed to ${doc.status}.`,
        link: teamLink,
        teamId: doc.id,
      })
    }
  }

  if (notifications.length > 0) {
    await createBulkNotifications(req.payload, notifications, req)
  }
}
