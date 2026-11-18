import type { Payload } from 'payload'

export async function seedNotifications(
  payload: Payload,
  userDocs: Record<string, string | number>,
  taskDocs: Record<string, string | number>,
  commentDocs: Record<string, string | number>,
  categoryDocs?: Record<string, string | number>,
  templateDocs?: Record<string, string | number>
): Promise<Record<string, string | number>> {
  const notificationDocs: Record<string, string | number> = {}

  const pmId = userDocs['pm@zoroflow.com']
  const devId = userDocs['dev@zoroflow.com']
  const taskCoreId = taskDocs['implement-tasks-collection']
  const commentRootId = commentDocs['task-comment-root']
  const issuesTasksCatId = categoryDocs?.['issues-tasks'] || categoryDocs?.['issuesAndTasks']
  const commentsMentionsCatId = categoryDocs?.['comments-mentions'] || categoryDocs?.['commentsAndMentions']
  const taskAssignedTemplateId = templateDocs?.['task_assigned'] || templateDocs?.['task-assigned']
  const mentionTemplateId = templateDocs?.['mention'] || templateDocs?.['user-mentioned']
  const commentReplyTemplateId = templateDocs?.['comment_reply'] || templateDocs?.['comment-reply']

  if (!devId || !pmId) {
    return notificationDocs
  }

  // 1. Task assigned notification for devUser
  const assignmentNotif = await payload.create({
    collection: 'notifications',
    data: {
      recipient: devId as any,
      sender: pmId as any,
      type: 'task_assigned',
      category: issuesTasksCatId ? (issuesTasksCatId as any) : undefined,
      template: taskAssignedTemplateId ? (taskAssignedTemplateId as any) : undefined,
      title: 'You were assigned to task: "Implement Tasks collection and scoped access control"',
      message: 'Status: in-progress | Priority: urgent',
      link: taskCoreId ? `/admin/collections/tasks/${taskCoreId}` : undefined,
      task: taskCoreId ? (taskCoreId as any) : undefined,
      read: false,
    },
    overrideAccess: true,
  })
  notificationDocs['dev-task-assigned'] = assignmentNotif.id

  // 2. Mention notification for devUser
  const mentionNotif = await payload.create({
    collection: 'notifications',
    data: {
      recipient: devId as any,
      sender: pmId as any,
      type: 'mention',
      category: commentsMentionsCatId ? (commentsMentionsCatId as any) : undefined,
      template: mentionTemplateId ? (mentionTemplateId as any) : undefined,
      title: 'You were mentioned in a comment',
      message: 'Hey @dev, please ensure the Comments collection supports threaded replies and user mentions.',
      link: taskCoreId ? `/admin/collections/tasks/${taskCoreId}` : undefined,
      task: taskCoreId ? (taskCoreId as any) : undefined,
      comment: commentRootId ? (commentRootId as any) : undefined,
      read: false,
    },
    overrideAccess: true,
  })
  notificationDocs['dev-mention'] = mentionNotif.id

  // 3. Comment reply notification for pmUser
  const replyNotif = await payload.create({
    collection: 'notifications',
    data: {
      recipient: pmId as any,
      sender: devId as any,
      type: 'comment_reply',
      category: commentsMentionsCatId ? (commentsMentionsCatId as any) : undefined,
      template: commentReplyTemplateId ? (commentReplyTemplateId as any) : undefined,
      title: 'New reply to your comment',
      message: 'Understood @pm! Working on the minimal Lexical rich text editor integration and threaded comments right now.',
      link: taskCoreId ? `/admin/collections/tasks/${taskCoreId}` : undefined,
      task: taskCoreId ? (taskCoreId as any) : undefined,
      read: true,
      readAt: new Date().toISOString(),
    },
    overrideAccess: true,
  })
  notificationDocs['pm-comment-reply'] = replyNotif.id

  return notificationDocs
}
