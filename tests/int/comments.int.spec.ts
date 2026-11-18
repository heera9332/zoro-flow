import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'
import { createLexicalContent, createLexicalWithMention } from '@/fields/defaultLexical'
import { processAuditJobs } from '@/services/auditService'

let payload: Payload

describe('Comments Collection (RichText, Threading, Mentions)', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any
  let sampleTaskId: number | string
  let sampleProjectId: number | string

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)

    adminUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      overrideAccess: true,
    })

    pmUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['pm@zoroflow.com'],
      overrideAccess: true,
    })

    devUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['dev@zoroflow.com'],
      overrideAccess: true,
    })

    sampleTaskId = seededData.tasks['implement-tasks-collection']
    sampleProjectId = seededData.projects['zoroflow-core']
  })

  it('allows authenticated user to create a comment with rich text and mentions on a task', async () => {
    const comment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Reviewing initial PR for tasks. Looks great @dev!'),
        task: sampleTaskId as number,
        author: pmUser.id,
        mentions: [devUser.id as number],
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(comment.id).toBeDefined()
    expect(comment.content).toBeDefined()
    expect((comment.content as any).root?.children?.length).toBeGreaterThan(0)
    const authorId = typeof comment.author === 'object' ? comment.author?.id : comment.author
    expect(authorId).toBe(pmUser.id)

    const mentions = (comment.mentions || []).map((m: any) => (typeof m === 'object' ? m.id : m))
    expect(mentions).toContain(devUser.id)
    expect(comment.isEdited).toBeFalsy()
  })

  it('supports threaded replies and inherits task association from parent comment', async () => {
    // 1. Create root comment
    const rootComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Root discussion topic on task architecture.'),
        task: sampleTaskId as number,
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // 2. Create reply referencing parentComment without explicitly passing task
    const replyComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Replying to root: I agree with the proposal.'),
        parentComment: rootComment.id as number,
        author: devUser.id,
        mentions: [pmUser.id as number],
      },
      user: devUser,
      overrideAccess: false,
    })

    expect(replyComment.parentComment).toBeDefined()
    const parentId =
      typeof replyComment.parentComment === 'object'
        ? replyComment.parentComment?.id
        : replyComment.parentComment
    expect(parentId).toBe(rootComment.id)

    // Verify task association was inherited from parent comment
    const inheritedTaskId =
      typeof replyComment.task === 'object' ? replyComment.task?.id : replyComment.task
    expect(inheritedTaskId).toBe(sampleTaskId)
  })

  it('supports project-level comments with mentions', async () => {
    const projectComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Project milestone discussion with @pm and @dev'),
        project: sampleProjectId as number,
        author: adminUser.id,
        mentions: [pmUser.id as number, devUser.id as number],
      },
      user: adminUser,
      overrideAccess: false,
    })

    expect(projectComment.id).toBeDefined()
    const projId =
      typeof projectComment.project === 'object'
        ? projectComment.project?.id
        : projectComment.project
    expect(projId).toBe(sampleProjectId)

    const mentions = (projectComment.mentions || []).map((m: any) =>
      typeof m === 'object' ? m.id : m
    )
    expect(mentions).toContain(pmUser.id)
    expect(mentions).toContain(devUser.id)
  })

  it('allows creating independent comments without task or project association', async () => {
    const independentComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Independent standalone comment / general discussion note'),
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(independentComment.id).toBeDefined()
    expect(independentComment.task).toBeFalsy()
    expect(independentComment.project).toBeFalsy()
    expect(independentComment.parentComment).toBeFalsy()
  })

  it('allows author to edit their own comment and marks isEdited as true', async () => {
    const comment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Original text before edit'),
        task: sampleTaskId as number,
        author: devUser.id,
      },
      user: devUser,
      overrideAccess: false,
    })

    expect(comment.isEdited).toBeFalsy()

    const updated = await payload.update({
      collection: 'comments',
      id: comment.id,
      data: {
        content: createLexicalContent('Updated text after edit'),
      },
      user: devUser,
      overrideAccess: false,
    })

    expect(updated.isEdited).toBe(true)
  })

  it('prevents non-author from editing someone else’s comment', async () => {
    const pmComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('PM private note'),
        task: sampleTaskId as number,
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    await expect(
      payload.update({
        collection: 'comments',
        id: pmComment.id,
        data: {
          content: createLexicalContent('Dev trying to modify PM note'),
        },
        user: devUser,
        overrideAccess: false,
      })
    ).rejects.toThrow()
  })

  it('creates audit log entries for comment creation and updates', async () => {
    const comment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Comment for audit test'),
        task: sampleTaskId as number,
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // Process queued asynchronous audit log jobs
    await processAuditJobs(payload)

    const logs = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { module: { equals: 'comments' } },
          { resourceId: { equals: String(comment.id) } },
        ],
      },
      user: adminUser,
      overrideAccess: false,
    })

    expect(logs.totalDocs).toBeGreaterThanOrEqual(1)
    expect(logs.docs[0].action).toBe('comments.create')
  })

  it('automatically extracts mentions from richText Lexical mention nodes into mentions relation', async () => {
    const comment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalWithMention('Hey ', devUser.id, 'Developer', ', please review!'),
        task: sampleTaskId as number,
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(comment.id).toBeDefined()
    const mentions = (comment.mentions || []).map((m: any) =>
      typeof m === 'object' ? m.id : m
    )
    expect(mentions).toContain(devUser.id)
  })

  it('supports mention search endpoint for active users with safe projection', async () => {
    const userConfig = payload.collections['users'].config
    const endpoints = Array.isArray(userConfig.endpoints) ? userConfig.endpoints : []
    const endpoint = endpoints.find((e: any) => e.path === '/mention-search')
    expect(endpoint).toBeDefined()

    // 1. Unauthenticated request should be rejected (401)
    const unauthReq: any = {
      user: null,
      query: { query: 'dev' },
      searchParams: new URLSearchParams('query=dev'),
      payload,
    }
    const unauthRes = await endpoint!.handler(unauthReq)
    expect(unauthRes.status).toBe(401)

    // 2. Authenticated search by display name / email
    const authReq: any = {
      user: devUser,
      query: { query: 'dev' },
      searchParams: new URLSearchParams('query=dev'),
      payload,
    }
    const authRes = await endpoint!.handler(authReq)
    expect(authRes.status).toBe(200)
    const authData = await authRes.json()
    expect(authData.users).toBeDefined()
    expect(authData.users.length).toBeGreaterThan(0)
    expect(authData.users.some((u: any) => u.email.includes('dev'))).toBe(true)

    // 3. Verifies safe projection (no sensitive fields like salt or hash)
    const firstUser = authData.users[0]
    expect(firstUser).toHaveProperty('id')
    expect(firstUser).toHaveProperty('email')
    expect(firstUser).toHaveProperty('displayName')
    expect(firstUser).not.toHaveProperty('salt')
    expect(firstUser).not.toHaveProperty('hash')
  })
})
