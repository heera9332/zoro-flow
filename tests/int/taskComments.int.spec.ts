import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'
import config from '@/payload.config'
import {
  type CommentRecord,
  buildCommentTree,
  countNestedReplies,
  sanitizeCommentHref,
} from '@/collections/tasks/components/commentTree'
import { createLexicalContent } from '@/fields/defaultLexical'
import { seedAll } from '@/seed/index'

describe('Task Comments Tree & Threading', () => {
  it('builds a chronological nested thread tree and counts replies', () => {
    const docs: CommentRecord[] = [
      {
        id: 10,
        parentComment: null,
        createdAt: '2026-12-07T10:00:00.000Z',
        updatedAt: '2026-12-07T10:00:00.000Z',
      },
      {
        id: 11,
        parentComment: { id: 10 },
        createdAt: '2026-12-07T10:05:00.000Z',
        updatedAt: '2026-12-07T10:05:00.000Z',
      },
      {
        id: 12,
        parentComment: 11,
        createdAt: '2026-12-07T10:10:00.000Z',
        updatedAt: '2026-12-07T10:10:00.000Z',
      },
      {
        id: 13,
        parentComment: null,
        createdAt: '2026-12-07T09:30:00.000Z',
        updatedAt: '2026-12-07T09:30:00.000Z',
      },
    ]

    const tree = buildCommentTree(docs)
    expect(tree.map((n) => n.comment.id)).toEqual([13, 10])
    expect(tree[1].replies).toHaveLength(1)
    expect(tree[1].replies[0].comment.id).toBe(11)
    expect(tree[1].replies[0].replies).toHaveLength(1)
    expect(tree[1].replies[0].replies[0].comment.id).toBe(12)
    expect(countNestedReplies(tree[1])).toBe(2)
  })

  it('promotes orphaned replies and safely breaks parentComment cycles', () => {
    const docs: CommentRecord[] = [
      {
        id: 1,
        parentComment: 999, // missing parent
        createdAt: '2026-12-07T10:00:00.000Z',
        updatedAt: '2026-12-07T10:00:00.000Z',
      },
      {
        id: 2,
        parentComment: 3, // cycle 2 <-> 3
        createdAt: '2026-12-07T10:01:00.000Z',
        updatedAt: '2026-12-07T10:01:00.000Z',
      },
      {
        id: 3,
        parentComment: 2,
        createdAt: '2026-12-07T10:02:00.000Z',
        updatedAt: '2026-12-07T10:02:00.000Z',
      },
    ]

    const tree = buildCommentTree(docs)
    expect(tree.map((n) => n.comment.id)).toEqual([1, 3])
    expect(tree[1].replies.map((r) => r.comment.id)).toEqual([2])
  })

  it('sanitizes comment link URLs', () => {
    expect(sanitizeCommentHref('https://example.com/path')).toBe('https://example.com/path')
    expect(sanitizeCommentHref('/admin/collections/tasks/1')).toBe('/admin/collections/tasks/1')
    expect(sanitizeCommentHref('mailto:team@zoroflow.com')).toBe('mailto:team@zoroflow.com')
    expect(sanitizeCommentHref('javascript:alert(1)')).toBeNull()
    expect(sanitizeCommentHref('data:text/html,<script>alert(1)</script>')).toBeNull()
  })

  describe('Payload task comments integration', () => {
    let payload: Payload
    let pmUser: Record<string, unknown> & { id: number }
    let devUser: Record<string, unknown> & { id: number }
    let taskId: number

    beforeAll(async () => {
      const payloadConfig = await config
      payload = await getPayload({ config: payloadConfig })
      const seeded = await seedAll(payload)

      pmUser = (await payload.findByID({
        collection: 'users',
        id: seeded.users['pm@zoroflow.com'],
        overrideAccess: true,
      })) as unknown as Record<string, unknown> & { id: number }

      devUser = (await payload.findByID({
        collection: 'users',
        id: seeded.users['dev@zoroflow.com'],
        overrideAccess: true,
      })) as unknown as Record<string, unknown> & { id: number }

      const createdTask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Task With Threaded Comments',
          slug: `task-comments-ui-${Date.now()}`,
          status: seeded.taskStatuses['todo'] as number,
          priority: 'medium',
          assignee: devUser.id,
          createdBy: pmUser.id,
        },
        overrideAccess: true,
      })
      taskId = createdTask.id
    })

    it('creates, threads, edits, and queries comments scoped to a task', async () => {
      const root = await payload.create({
        collection: 'comments',
        data: {
          task: taskId,
          content: createLexicalContent('Initial comment on task page'),
        },
        user: pmUser,
        overrideAccess: false,
      })

      const reply = await payload.create({
        collection: 'comments',
        data: {
          task: taskId,
          parentComment: root.id,
          content: createLexicalContent('Threaded reply from dev'),
        },
        user: devUser,
        overrideAccess: false,
      })

      try {
        const res = await payload.find({
          collection: 'comments',
          where: {
            task: { equals: taskId },
          },
          sort: 'createdAt',
          limit: 200,
          depth: 1,
          user: devUser,
          overrideAccess: false,
        })

        const tree = buildCommentTree(res.docs as unknown as CommentRecord[])
        expect(tree).toHaveLength(1)
        expect(tree[0].comment.id).toBe(root.id)
        expect(tree[0].replies).toHaveLength(1)
        expect(tree[0].replies[0].comment.id).toBe(reply.id)

        const editedReply = await payload.update({
          collection: 'comments',
          id: reply.id,
          data: {
            content: createLexicalContent('Edited threaded reply'),
          },
          user: devUser,
          overrideAccess: false,
        })
        expect(editedReply.isEdited).toBe(true)

        // Dev cannot edit PM's root comment
        await expect(
          payload.update({
            collection: 'comments',
            id: root.id,
            data: {
              content: createLexicalContent('Unauthorized edit'),
            },
            user: devUser,
            overrideAccess: false,
          })
        ).rejects.toThrow()
      } finally {
        await payload.delete({
          collection: 'comments',
          where: { task: { equals: taskId } },
          overrideAccess: true,
        })
        await payload.delete({
          collection: 'tasks',
          id: taskId,
          overrideAccess: true,
        })
      }
    })
  })
})
