import type { CollectionConfig } from 'payload'
import { getRelationId, resolvePermission } from '../access/rbac'
import { defaultLexical, extractMentionsFromLexical } from '../fields/defaultLexical'
import { logAuditEvent } from '../services/auditService'
import { createNotification, createBulkNotifications } from '../services/notificationService'

export const Comments: CollectionConfig = {
  slug: 'comments',
  admin: {
    useAsTitle: 'id',
    group: 'Workspace',
    defaultColumns: ['author', 'task', 'project', 'parentComment', 'createdAt'],
  },
  access: {
    read: ({ req }) => Boolean(req.user?.id),
    create: ({ req }) => Boolean(req.user?.id),
    update: async ({ req, id }) => {
      if (!req.user?.id) return false

      // Super Admin or manager with 'all' tasks scope can moderate
      const adminScope = await resolvePermission(req, 'tasks.update')
      if (adminScope === 'all') return true

      // Author can update their own comment
      if (id) {
        const comment = await req.payload.findByID({
          collection: 'comments',
          id,
          depth: 0,
          overrideAccess: true,
        })
        if (comment) {
          const authorId = getRelationId(comment.author)
          return String(authorId) === String(req.user.id)
        }
      }

      return {
        author: {
          equals: req.user.id,
        },
      }
    },
    delete: async ({ req, id }) => {
      if (!req.user?.id) return false

      const adminScope = await resolvePermission(req, 'tasks.delete')
      if (adminScope === 'all') return true

      if (id) {
        const comment = await req.payload.findByID({
          collection: 'comments',
          id,
          depth: 0,
          overrideAccess: true,
        })
        if (comment) {
          const authorId = getRelationId(comment.author)
          return String(authorId) === String(req.user.id)
        }
      }

      return {
        author: {
          equals: req.user.id,
        },
      }
    },
  },
  hooks: {
    beforeValidate: [
      async ({ data, req, operation }) => {
        if (!data) return data

        // Default author to current user on creation
        if (operation === 'create' && req.user?.id && !data.author) {
          data.author = req.user.id
        }

        // Thread inheritance: if replying to a parentComment, inherit task/project if missing
        if (data.parentComment) {
          const parentId = getRelationId(data.parentComment)
          if (parentId) {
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
        }

        // Auto-extract and sync mentions from richText content if present
        if (data.content) {
          const extractedMentions = extractMentionsFromLexical(data.content)
          if (extractedMentions.length) {
            const currentMentions = (data.mentions || [])
              .map(getRelationId)
              .filter((id: unknown): id is string | number => id !== undefined && id !== null)
            const combined = Array.from(new Set([...currentMentions, ...extractedMentions]))
            data.mentions = combined as any
          }
        }

        // Track edit state on updates
        if (operation === 'update') {
          data.isEdited = true
        }

        return data
      },
    ],
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        if (req.context?.skipScopeEnforcement || !req.user) {
          return data
        }

        // Prevent changing the author on update
        if (operation === 'update' && originalDoc) {
          if ('author' in data) {
            const oldAuthor = getRelationId(originalDoc.author)
            const newAuthor = getRelationId(data.author)
            if (newAuthor !== undefined && String(newAuthor) !== String(oldAuthor)) {
              throw new Error('Comment author cannot be changed')
            }
          }

          // Authorize update: author or super-admin
          const isAuthor = String(getRelationId(originalDoc.author)) === String(req.user.id)
          const adminScope = await resolvePermission(req, 'tasks.update')
          if (!isAuthor && adminScope !== 'all') {
            throw new Error('You can only edit your own comments')
          }
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, req, operation }) => {
        // 1. Audit log
        const mentionsCount = Array.isArray(doc.mentions) ? doc.mentions.length : 0
        await logAuditEvent({
          req,
          action: `comments.${operation}`,
          module: 'comments',
          resourceId: String(doc.id),
          details: {
            author: getRelationId(doc.author),
            task: getRelationId(doc.task),
            project: getRelationId(doc.project),
            parentComment: getRelationId(doc.parentComment),
            mentionsCount,
            isEdited: doc.isEdited,
          },
        })

        // 2. In-App Notifications
        const authorId = getRelationId(doc.author)
        const taskId = getRelationId(doc.task)
        const projectId = getRelationId(doc.project)
        const parentCommentId = getRelationId(doc.parentComment)

        // a) Mentions notification on comment creation
        if (operation === 'create' && Array.isArray(doc.mentions) && doc.mentions.length > 0) {
          const mentionedIds = (doc.mentions as unknown[])
            .map(getRelationId)
            .filter((id: unknown): id is string | number => id !== undefined && id !== null)

          const notifications = mentionedIds.map((recipientId: string | number) => ({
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

        // b) Threaded reply notification (notify author of parent comment)
        if (operation === 'create' && parentCommentId) {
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
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await logAuditEvent({
          req,
          action: 'comments.delete',
          module: 'comments',
          resourceId: String(doc.id),
          details: {
            author: getRelationId(doc.author),
            task: getRelationId(doc.task),
            project: getRelationId(doc.project),
          },
        })
      },
    ],
  },
  fields: [
    {
      name: 'content',
      type: 'richText',
      editor: defaultLexical,
      required: true,
      admin: {
        description: 'Comment content with rich text formatting',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      defaultValue: ({ user }) => user?.id,
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'task',
      type: 'relationship',
      relationTo: 'tasks',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Associated task',
      },
    },
    {
      name: 'project',
      type: 'relationship',
      relationTo: 'projects',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Associated project',
      },
    },
    {
      name: 'parentComment',
      type: 'relationship',
      relationTo: 'comments',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Parent comment for threaded replies',
      },
    },
    {
      name: 'mentions',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Users mentioned in this comment',
      },
    },
    {
      name: 'isEdited',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Whether this comment was modified after creation',
      },
    },
  ],
  timestamps: true,
}
