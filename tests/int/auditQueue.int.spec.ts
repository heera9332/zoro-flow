import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'
import { processAuditJobs, queueAuditEvent, logAuditEvent } from '@/services/auditService'

let payload: Payload

describe('Asynchronous Audit Log System via Payload Job Queue', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any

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

    // Drain any leftover jobs from seeding
    await processAuditJobs(payload)
  })

  it('queues project creation asynchronously into payload-jobs without waiting for audit log record', async () => {
    const uniqueSlug = `audit-proj-${Date.now()}`
    const project = await payload.create({
      collection: 'projects',
      data: {
        title: 'Async Audit Test Project',
        slug: uniqueSlug,
        status: 'in-progress',
        priority: 'high',
        owner: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // Immediately after creation, check that a job was queued in payload-jobs
    const queuedJobs = await payload.find({
      collection: 'payload-jobs',
      where: {
        and: [
          { taskSlug: { equals: 'logAuditEvent' } },
          { queue: { equals: 'audit-logs' } },
          { completedAt: { exists: false } },
        ],
      },
      overrideAccess: true,
    })

    expect(queuedJobs.totalDocs).toBeGreaterThanOrEqual(1)
    const matchingJob = queuedJobs.docs.find(
      (j: any) => j.input?.action === 'projects.create' && j.input?.resourceId === String(project.id)
    )
    expect(matchingJob).toBeDefined()
    expect((matchingJob?.input as any)?.module).toBe('projects')

    // Process the queued jobs
    await processAuditJobs(payload)

    // Verify audit log record now exists in audit-logs collection
    const auditLogs = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { module: { equals: 'projects' } },
          { resourceId: { equals: String(project.id) } },
          { action: { equals: 'projects.create' } },
        ],
      },
      overrideAccess: true,
    })

    expect(auditLogs.totalDocs).toBe(1)
    expect(auditLogs.docs[0].action).toBe('projects.create')
    expect(auditLogs.docs[0].details).toMatchObject({
      title: 'Async Audit Test Project',
      status: 'in-progress',
    })
  })

  it('queues task lifecycle events (create, status_change, assigned, delete) asynchronously', async () => {
    const uniqueSlug = `task-audit-${Date.now()}`

    // 1. Create task
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task for Lifecycle Audit',
        slug: uniqueSlug,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'medium',
        assignee: pmUser.id,
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // 2. Update task status and assignee
    await payload.update({
      collection: 'tasks',
      id: task.id,
      data: {
        status: seededData.taskStatuses['in-progress'] as number,
        assignee: devUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // 3. Delete task
    await payload.delete({
      collection: 'tasks',
      id: task.id,
      user: adminUser,
      overrideAccess: false,
    })

    // Process all queued audit jobs
    await processAuditJobs(payload)

    // Verify all lifecycle audit logs were written
    const taskLogs = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { module: { equals: 'tasks' } },
          { resourceId: { equals: String(task.id) } },
        ],
      },
      overrideAccess: true,
      sort: 'createdAt',
    })

    const actions = taskLogs.docs.map((doc) => doc.action)
    expect(actions).toContain('tasks.create')
    expect(actions).toContain('tasks.update')
    expect(actions).toContain('tasks.status_change')
    expect(actions).toContain('tasks.assigned')
    expect(actions).toContain('tasks.delete')

    const statusChangeLog = taskLogs.docs.find((d) => d.action === 'tasks.status_change')
    expect(statusChangeLog?.details).toMatchObject({
      oldStatus: 'todo',
      newStatus: 'in-progress',
    })

    const assignedLog = taskLogs.docs.find((d) => d.action === 'tasks.assigned')
    expect(assignedLog?.details).toMatchObject({
      oldAssignee: pmUser.id,
      newAssignee: devUser.id,
    })
  })

  it('captures team and user audit events asynchronously through queue', async () => {
    // 1. Create team
    const teamSlug = `audit-team-${Date.now()}`
    const team = await payload.create({
      collection: 'teams',
      data: {
        name: 'Audit Team',
        slug: teamSlug,
        status: 'active',
      },
      user: adminUser,
      overrideAccess: false,
    })

    // 2. Update user status
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        status: 'suspended',
      },
      user: adminUser,
      overrideAccess: false,
    })

    // Restore user status
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        status: 'active',
      },
      user: adminUser,
      overrideAccess: false,
    })

    // Process queue
    await processAuditJobs(payload)

    // Verify team audit log
    const teamLogs = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { module: { equals: 'teams' } },
          { resourceId: { equals: String(team.id) } },
        ],
      },
      overrideAccess: true,
    })
    expect(teamLogs.totalDocs).toBeGreaterThanOrEqual(1)
    expect(teamLogs.docs[0].action).toBe('teams.create')

    // Verify user status change audit log
    const userLogs = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { module: { equals: 'users' } },
          { resourceId: { equals: String(devUser.id) } },
          { action: { equals: 'users.status_change' } },
        ],
      },
      overrideAccess: true,
    })
    expect(userLogs.totalDocs).toBeGreaterThanOrEqual(1)
  })

  it('allows direct queueAuditEvent with custom metadata and IP address', async () => {
    const testResourceId = `test-user-login-${Date.now()}`
    const fakeReq = {
      payload,
      user: adminUser,
      headers: new Headers({ 'x-forwarded-for': '203.0.113.195' }),
    } as any

    await queueAuditEvent({
      req: fakeReq,
      action: 'security.login_attempt',
      module: 'auth',
      resourceId: testResourceId,
      details: {
        strategy: 'password',
        successful: true,
        userAgent: 'Vitest/4.0',
      },
    })

    await processAuditJobs(payload)

    const auditEntry = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { action: { equals: 'security.login_attempt' } },
          { resourceId: { equals: testResourceId } },
        ],
      },
      overrideAccess: true,
    })

    expect(auditEntry.totalDocs).toBe(1)
    expect(auditEntry.docs[0].ipAddress).toBe('203.0.113.195')
    expect(auditEntry.docs[0].module).toBe('auth')
    expect(auditEntry.docs[0].details).toMatchObject({
      strategy: 'password',
      successful: true,
    })
  })

  it('never interrupts caller flow when logAuditEvent is called in non-blocking fashion', async () => {
    const dummyReq = {
      payload: {
        ...payload,
        jobs: {
          queue: async () => {
            throw new Error('Simulated queue outage')
          },
        },
      },
      user: adminUser,
    } as any

    // Should resolve without throwing
    await expect(
      logAuditEvent({
        req: dummyReq,
        action: 'test.resilience',
        module: 'test',
      })
    ).resolves.toBeUndefined()
  })
})
