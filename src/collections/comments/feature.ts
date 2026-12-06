import type { PayloadRequest } from 'payload'
import { getRelationId, resolvePermission } from '@/access/rbac'
import { extractMentionsFromLexical } from '@/fields/defaultLexical'
import { createBulkNotifications, createNotification } from '@/services/notificationService'

/**
 * Inherits `task` and `project` from `parentComment` when replying to an existing thread.
 */
export async function inheritParentThreadContext(
  data: Record<string, unknown>,
  req: PayloadRequest
): Promise<void> {
  if (!data.parentComment) return

  const parentId = getRelationId(data.parentComment)
  if (!parentId) return

  const parent = await req.payload.findByID({
    collection: 'comments',
    id: parentId,
    depth: 0,
    overrideAccess: true,
  })
  if (parent) {
    if (!data.task && parent.task) {
      data.task = getRelationId(parent.task)
    }
    if (!data.project && parent.project) {
      data.project = getRelationId(parent.project)
    }
  }
}

/**
 * Extracts mention node IDs from Lexical richText content and merges them into `data.mentions`.
 */
export function syncMentionsFromContent(data: Record<string, unknown>): void {
  if (!data.content) return

  const extractedMentions = extractMentionsFromLexical(data.content)
  if (!extractedMentions.length) return

  const existingList = Array.isArray(data.mentions) ? data.mentions : []
  const currentMentions = existingList
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)

  data.mentions = Array.from(new Set([...currentMentions, ...extractedMentions]))
}

/**
 * Enforces author immutability and edit authorization on comment updates.
 */
export async function validateCommentUpdateAuthorization({
  data,
  req,
  originalDoc,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
  originalDoc: Record<string, unknown>
}): Promise<void> {
  if (!req.user) return

  if ('author' in data) {
    const oldAuthor = getRelationId(originalDoc.author)
    const newAuthor = getRelationId(data.author)
    if (newAuthor !== undefined && String(newAuthor) !== String(oldAuthor)) {
      throw new Error('Comment author cannot be changed')
    }
  }

  const isAuthor = String(getRelationId(originalDoc.author)) === String(req.user.id)
  const taskAdminScope = await resolvePermission(req, 'tasks.update')
  const projectAdminScope = await resolvePermission(req, 'projects.update')
  if (!isAuthor && taskAdminScope !== 'all' && projectAdminScope !== 'all') {
    throw new Error('You can only edit your own comments')
  }
}

/**
 * Dispatches in-app notifications for comment mentions and threaded replies.
 */
export async function dispatchCommentNotifications({
  doc,
  req,
  operation,
}: {
  doc: Record<string, unknown> & { id: string | number }
  req: PayloadRequest
  operation: 'create' | 'update'
}): Promise<void> {
  if (operation !== 'create') return

  const authorId = getRelationId(doc.author)
  const taskId = getRelationId(doc.task)
  const projectId = getRelationId(doc.project)
  const parentCommentId = getRelationId(doc.parentComment)

  if (Array.isArray(doc.mentions) && doc.mentions.length > 0) {
    const mentionedIds = (doc.mentions as unknown[])
      .map(getRelationId)
      .filter((id): id is string | number => id !== undefined && id !== null)

    const notifications = mentionedIds.map((recipientId) => ({
      recipientId,
      senderId: authorId,
      type: 'mention' as const,
      title: 'You were mentioned in a comment',
      message: 'You have been mentioned in a comment discussion.',
      link: taskId
        ? `/admin/collections/tasks/${taskId}`
        : `/admin/collections/comments/${doc.id}`,
      taskId,
      projectId,
      commentId: doc.id,
    }))

    await createBulkNotifications(req.payload, notifications, req)
  }

  if (parentCommentId) {
    try {
      const parentComment = await req.payload.findByID({
        collection: 'comments',
        id: parentCommentId,
        depth: 0,
        overrideAccess: true,
        req,
      })
      if (parentComment) {
        const parentAuthorId = getRelationId(parentComment.author)
        if (parentAuthorId) {
          await createNotification(
            req.payload,
            {
              recipientId: parentAuthorId,
              senderId: authorId,
              type: 'comment_reply',
              title: 'New reply to your comment',
              message: 'Someone replied to your comment thread.',
              link: taskId
                ? `/admin/collections/tasks/${taskId}`
                : `/admin/collections/comments/${doc.id}`,
              taskId,
              projectId,
              commentId: doc.id,
            },
            req
          )
        }
      }
    } catch {
      // Ignore error if parent comment was not found
    }
  }
}
