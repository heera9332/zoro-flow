import type { Payload } from 'payload'
import { createLexicalContent } from '../fields/defaultLexical'

export async function seedComments(
  payload: Payload,
  userDocs: Record<string, string | number>,
  projectDocs: Record<string, string | number>,
  taskDocs: Record<string, string | number>
): Promise<Record<string, string | number>> {
  const commentDocs: Record<string, string | number> = {}

  const pmId = userDocs['pm@zoroflow.com']
  const devId = userDocs['dev@zoroflow.com']
  const adminId = userDocs['admin@zoroflow.com']
  const taskCoreId = taskDocs['implement-tasks-collection']
  const projectCoreId = projectDocs['zoroflow-core']

  if (!pmId || !devId || !taskCoreId) {
    return commentDocs
  }

  // 1. Top-level comment on task with @dev mention
  const rootTaskComment = await payload.create({
    collection: 'comments',
    data: {
      content: createLexicalContent('Hey @dev, please ensure the Comments collection supports threaded replies and user mentions.'),
      author: pmId as any,
      task: taskCoreId as any,
      mentions: [devId as any],
    },
    overrideAccess: true,
  })
  commentDocs['task-comment-root'] = rootTaskComment.id

  // 2. Threaded reply to rootTaskComment by dev
  const replyTaskComment = await payload.create({
    collection: 'comments',
    data: {
      content: createLexicalContent('Understood @pm! Working on the minimal Lexical rich text editor integration and threaded comments right now.'),
      author: devId as any,
      parentComment: rootTaskComment.id as any,
      mentions: [pmId as any],
    },
    overrideAccess: true,
  })
  commentDocs['task-comment-reply'] = replyTaskComment.id

  // 3. Project-level discussion comment
  if (adminId && projectCoreId) {
    const projectComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Sprint progress is looking strong. Let us review deliverables by Friday.'),
        author: adminId as any,
        project: projectCoreId as any,
        mentions: [pmId as any],
      },
      overrideAccess: true,
    })
    commentDocs['project-comment-root'] = projectComment.id
  }

  return commentDocs
}
