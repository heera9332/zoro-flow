import type { Payload, PayloadRequest } from 'payload'
import { getRelationId } from '../access/rbac'

export type NotificationType =
  | 'task_assigned'
  | 'mention'
  | 'task_completed'
  | 'comment_reply'
  | 'due_date_reminder'
  | 'system'

export interface CreateNotificationOptions {
  recipientId: string | number
  senderId?: string | number | null
  type: NotificationType
  title: string
  message?: string
  link?: string
  taskId?: string | number | null
  projectId?: string | number | null
  commentId?: string | number | null
}

/**
 * Creates an in-app notification with validation and self-notification suppression.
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
        comment: options.commentId ? (getRelationId(options.commentId) as any) : undefined,
        read: false,
      },
      overrideAccess: true, // System-level creation
      req,
    })

    return created.id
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
