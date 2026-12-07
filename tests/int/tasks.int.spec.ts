import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { DEFAULT_TASK_COLUMNS, applyKanbanPreferences } from '@/collections/tasks/constants'
import { seedAll } from '@/seed/index'
import { createLexicalContent, createLexicalWithMention } from '@/fields/defaultLexical'
import { processAuditJobs } from '@/services/auditService'

let payload: Payload

describe('Tasks Collection & Authorization', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any
  let salesUser: any

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    // Seed permissions, roles, teams, users, projects, and tasks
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

    salesUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['sales@zoroflow.com'],
      overrideAccess: true,
    })
  })

  it('denies unauthenticated requests to read tasks', async () => {
    await expect(
      payload.find({
        collection: 'tasks',
        user: null as any,
        overrideAccess: false,
      })
    ).rejects.toThrow()
  })

  it('allows Super Admin to view all tasks across all teams', async () => {
    const adminTasks = await payload.find({
      collection: 'tasks',
      user: adminUser,
      overrideAccess: false,
    })
    expect(adminTasks.totalDocs).toBeGreaterThanOrEqual(5)
  })

  it('scopes Project Manager view to their assigned teams and own tasks', async () => {
    // PM is on Engineering and Product & Design teams
    const pmTasks = await payload.find({
      collection: 'tasks',
      user: pmUser,
      pagination: false,
      overrideAccess: false,
    })

    const slugs = pmTasks.docs.map((t) => t.slug)
    // Should include engineering and product-design tasks
    expect(slugs).toContain('setup-dynamic-rbac-schema')
    expect(slugs).toContain('implement-tasks-collection')
    expect(slugs).toContain('design-kanban-board')
    expect(slugs).toContain('onboarding-interview-synthesis')
    // Should NOT include Sales Campaign task (team: sales-growth, assignee: salesUser, creator: salesUser)
    expect(slugs).not.toContain('draft-enterprise-outreach-templates')
  })

  it('scopes Developer view to only tasks assigned to them or created by them', async () => {
    // Dev has 'own' scope for tasks.view
    const devTasks = await payload.find({
      collection: 'tasks',
      user: devUser,
      limit: 100,
      overrideAccess: false,
    })

    const slugs = devTasks.docs.map((t) => t.slug)
    // Dev is assignee for setup-dynamic-rbac-schema, implement-tasks-collection, design-kanban-board
    expect(slugs).toContain('setup-dynamic-rbac-schema')
    expect(slugs).toContain('implement-tasks-collection')
    expect(slugs).toContain('design-kanban-board')
    // Should not see PM's or Sales's tasks where Dev is neither assignee nor creator
    expect(slugs).not.toContain('onboarding-interview-synthesis')
    expect(slugs).not.toContain('draft-enterprise-outreach-templates')
  })

  it('prevents Developer from assigning a task to someone else without tasks.assign', async () => {
    // Dev does not have tasks.assign permission
    await expect(
      payload.create({
        collection: 'tasks',
        data: {
          title: 'Dev Delegating Task',
          slug: `dev-delegating-${Date.now()}`,
          status: seededData.taskStatuses['todo'] as number,
          priority: 'medium',
          assignee: pmUser.id,
          createdBy: devUser.id,
        },
        user: devUser,
        overrideAccess: false,
      })
    ).rejects.toThrow(/permission to assign tasks to other users/)
  })

  it('allows Developer to create a task assigned to themselves', async () => {
    const devCreatedTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Dev Self Assigned Spike',
        slug: `dev-spike-${Date.now()}`,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'low',
        assignee: devUser.id,
        createdBy: devUser.id,
      },
      user: devUser,
      overrideAccess: false,
    })

    expect(devCreatedTask.id).toBeDefined()
    expect(devCreatedTask.title).toBe('Dev Self Assigned Spike')
    expect(
      typeof devCreatedTask.createdBy === 'object'
        ? devCreatedTask.createdBy?.id
        : devCreatedTask.createdBy
    ).toBe(devUser.id)
  })

  it('allows user with tasks.complete to mark a task as completed and sets completedAt', async () => {
    // Dev has tasks.complete with 'own' scope
    const devTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task To Complete',
        slug: `task-to-complete-${Date.now()}`,
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'medium',
        assignee: devUser.id,
        createdBy: devUser.id,
      },
      user: devUser,
      overrideAccess: false,
    })

    expect(devTask.completedAt).toBeFalsy()

    const completed = await payload.update({
      collection: 'tasks',
      id: devTask.id,
      data: {
        status: seededData.taskStatuses['completed'] as number,
      },
      user: devUser,
      overrideAccess: false,
    })

    const completedStatusId =
      typeof completed.status === 'object' ? completed.status?.id : completed.status
    expect(completedStatusId).toBe(seededData.taskStatuses['completed'])
    expect(completed.completedAt).toBeDefined()
  })

  it('prevents a user without tasks.complete from marking a task completed', async () => {
    // Create a role with tasks.view and tasks.update, but without tasks.complete
    const roleNoComplete = await payload.create({
      collection: 'roles',
      data: {
        name: 'Updater Without Complete',
        slug: `no-complete-${Date.now()}`,
        status: 'active',
      },
      overrideAccess: true,
    })

    const viewPerm = await payload.find({
      collection: 'permissions',
      where: { slug: { equals: 'tasks.view' } },
      overrideAccess: true,
    })
    const updatePerm = await payload.find({
      collection: 'permissions',
      where: { slug: { equals: 'tasks.update' } },
      overrideAccess: true,
    })

    await payload.create({
      collection: 'role-permissions',
      data: {
        role: roleNoComplete.id as any,
        scope: 'all',
        permissions: [viewPerm.docs[0].id as any, updatePerm.docs[0].id as any],
      },
      overrideAccess: true,
    })

    const updaterUser = await payload.create({
      collection: 'users',
      data: {
        email: `updater-no-complete-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [roleNoComplete.id as any],
      },
      overrideAccess: true,
    })

    const taskToUpdate = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task To Test Without Complete Perm',
        slug: `task-no-complete-${Date.now()}`,
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'medium',
        assignee: updaterUser.id,
        createdBy: updaterUser.id,
      },
      overrideAccess: true,
    })

    // User can update other fields like description
    const updatedDesc = await payload.update({
      collection: 'tasks',
      id: taskToUpdate.id,
      data: {
        description: createLexicalContent('Updated task description'),
      },
      user: updaterUser,
      overrideAccess: false,
    })
    expect(updatedDesc.description).toBeDefined()
    expect((updatedDesc.description as any)?.root?.children?.length).toBeGreaterThan(0)

    // But cannot change status to completed
      await expect(
        payload.update({
          collection: 'tasks',
          id: taskToUpdate.id,
          data: {
            status: seededData.taskStatuses['completed'] as number,
          },
          user: updaterUser,
          overrideAccess: false,
        })
      ).rejects.toThrow(/permission to change task completion status/)
  })

  it('supports parentTask subtask relationships and calculates loggedHours from timeEntries', async () => {
    const parent = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Parent Epic Task',
        slug: `parent-epic-${Date.now()}`,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'high',
        assignee: pmUser.id,
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    const subtask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Subtask 1',
        slug: `subtask-1-${Date.now()}`,
        parentTask: parent.id,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'medium',
        assignee: pmUser.id,
        createdBy: pmUser.id,
        timeEntries: [
          {
            user: pmUser.id,
            hours: 3.5,
            date: new Date().toISOString(),
            note: 'Initial research',
          },
          {
            user: pmUser.id,
            hours: 2.0,
            date: new Date().toISOString(),
            note: 'Spec writing',
          },
        ],
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(subtask.parentTask).toBeDefined()
    const parentId =
      typeof subtask.parentTask === 'object' ? subtask.parentTask?.id : subtask.parentTask
    expect(parentId).toBe(parent.id)
    expect(subtask.loggedHours).toBe(5.5)
  })

  it('creates audit log entries when tasks are created and updated', async () => {
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Audit Log Test Task',
        slug: `audit-test-task-${Date.now()}`,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'low',
        assignee: pmUser.id,
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // Process queued asynchronous audit log jobs
    await processAuditJobs(payload)

    const auditLogs = await payload.find({
      collection: 'audit-logs',
      where: {
        and: [
          { module: { equals: 'tasks' } },
          { resourceId: { equals: String(task.id) } },
        ],
      },
      user: adminUser,
      overrideAccess: false,
    })

    expect(auditLogs.totalDocs).toBeGreaterThanOrEqual(1)
    expect(auditLogs.docs[0].action).toBe('tasks.create')
  })

  it('allows creating tasks completely independently without project, team, or assignee', async () => {
    const independentTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Completely Independent Task',
        slug: `independent-task-${Date.now()}`,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'medium',
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(independentTask.id).toBeDefined()
    expect(independentTask.project).toBeFalsy()
    expect(independentTask.team).toBeFalsy()
    expect(independentTask.assignee).toBeFalsy()
    expect(
      typeof independentTask.createdBy === 'object'
        ? independentTask.createdBy?.id
        : independentTask.createdBy
    ).toBe(pmUser.id)
  })

  it('supports rich text description with mentions on tasks', async () => {
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task with Rich Text Description',
        slug: `task-richtext-${Date.now()}`,
        description: createLexicalWithMention(
          'Please inspect architecture and coordinate with ',
          devUser.id,
          'Developer',
          ' for review.'
        ),
        status: seededData.taskStatuses['todo'] as number,
        priority: 'high',
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(task.id).toBeDefined()
    expect(task.description).toBeDefined()
    const children = (task.description as any)?.root?.children
    expect(children).toBeDefined()
    expect(children.length).toBeGreaterThan(0)
  })

  it('auto-generates unique slugs when slug is omitted during task creation', async () => {
    const title = `Auto Slug Task ${Date.now()}`
    const first = await payload.create({
      collection: 'tasks',
      data: {
        title,
        priority: 'medium',
      } as any,
      user: pmUser,
      overrideAccess: false,
    })

    const second = await payload.create({
      collection: 'tasks',
      data: {
        title,
        priority: 'medium',
      } as any,
      user: pmUser,
      overrideAccess: false,
    })

    expect(first.slug).toBeTruthy()
    expect(second.slug).toBeTruthy()
    expect(second.slug).not.toBe(first.slug)
    expect(second.slug).toBe(`${first.slug}-2`)

    await payload.delete({ collection: 'tasks', id: first.id, overrideAccess: true })
    await payload.delete({ collection: 'tasks', id: second.id, overrideAccess: true })
  })

  it('seeds all system task statuses with isSystem protection', async () => {
    const expectedSlugs = [
      'todo',
      'in-progress',
      'completed',
      'draft',
      'in-draft',
      'blocked',
      'review',
      'qa',
      'cancelled',
    ]

    for (const slug of expectedSlugs) {
      expect(seededData.taskStatuses[slug]).toBeDefined()
    }

    const res = await payload.find({
      collection: 'task-statuses',
      where: {
        slug: { in: expectedSlugs },
      },
      limit: 20,
      overrideAccess: true,
    })

    expect(res.totalDocs).toBe(expectedSlugs.length)
    for (const statusDoc of res.docs) {
      expect(statusDoc.isSystem).toBe(true)
    }

    const cancelledDoc = res.docs.find((s) => s.slug === 'cancelled')!
    await expect(
      payload.delete({
        collection: 'task-statuses',
        id: cancelledDoc.id,
        user: adminUser,
        overrideAccess: false,
      })
    ).rejects.toThrow(/Default system task statuses cannot be deleted/)
  })

  it('applies per-user Kanban column visibility and order preferences without mutating global task-statuses', async () => {
    const adminCols = applyKanbanPreferences(DEFAULT_TASK_COLUMNS, {
      visibility: { draft: false, cancelled: false },
      order: ['completed', 'todo'],
    })

    expect(adminCols.find((c) => c.value === 'draft')?.visible).toBe(false)
    expect(adminCols.find((c) => c.value === 'cancelled')?.visible).toBe(false)
    expect(adminCols.find((c) => c.value === 'todo')?.visible).toBe(true)
    expect(adminCols[0].value).toBe('completed')
    expect(adminCols[1].value).toBe('todo')

    // Other user with no preference keeps global defaults visible
    const devCols = applyKanbanPreferences(DEFAULT_TASK_COLUMNS, null)
    expect(devCols.find((c) => c.value === 'draft')?.visible).toBe(true)
    expect(devCols.find((c) => c.value === 'cancelled')?.visible).toBe(true)
    expect(devCols[0].value).toBe('todo')

    // Persist preference for adminUser in payload-preferences and verify isolation from devUser
    await payload.delete({
      collection: 'payload-preferences',
      where: {
        key: { equals: 'tasks-kanban-columns' },
      },
      overrideAccess: true,
    })

    await payload.create({
      collection: 'payload-preferences',
      data: {
        key: 'tasks-kanban-columns',
        user: {
          relationTo: 'users',
          value: adminUser.id,
        },
        value: {
          visibility: { draft: false, blocked: false },
        },
      },
      user: adminUser,
      overrideAccess: false,
    })

    const devPrefs = await payload.find({
      collection: 'payload-preferences',
      where: {
        key: { equals: 'tasks-kanban-columns' },
      },
      user: devUser,
      overrideAccess: false,
    })
    expect(devPrefs.totalDocs).toBe(0)

    const adminPrefs = await payload.find({
      collection: 'payload-preferences',
      where: {
        key: { equals: 'tasks-kanban-columns' },
      },
      user: adminUser,
      overrideAccess: false,
    })
    expect(adminPrefs.totalDocs).toBe(1)

    await payload.delete({
      collection: 'payload-preferences',
      where: {
        key: { equals: 'tasks-kanban-columns' },
      },
      overrideAccess: true,
    })
  })

  it('supports reportedTo field for own-scope access, completion notifications, and audit logging', async () => {
    const reportedTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task Reported To Dev',
        slug: `reported-to-dev-${Date.now()}`,
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'high',
        assignee: pmUser.id,
        reportedTo: devUser.id,
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    const unrelatedTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Unrelated PM Task',
        slug: `unrelated-pm-${Date.now()}`,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'low',
        assignee: pmUser.id,
        reportedTo: adminUser.id,
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    const sameCreatorAndReportedTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Same Creator And ReportedTo Task',
        slug: `same-creator-reported-${Date.now()}`,
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'medium',
        assignee: devUser.id,
        reportedTo: pmUser.id,
        createdBy: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    try {
      const reportedToId =
        typeof reportedTask.reportedTo === 'object'
          ? reportedTask.reportedTo?.id
          : reportedTask.reportedTo
      expect(reportedToId).toBe(devUser.id)

      // Dev has 'own' scope for tasks.view and tasks.update: can read & update when reportedTo === devUser.id
      const devVisible = await payload.find({
        collection: 'tasks',
        where: {
          id: { in: [reportedTask.id, unrelatedTask.id] },
        },
        user: devUser,
        overrideAccess: false,
      })
      expect(devVisible.docs.map((d) => d.id)).toEqual([reportedTask.id])

      // Dev cannot read or update unrelatedTask where Dev is not assignee, createdBy, or reportedTo
      await expect(
        payload.findByID({
          collection: 'tasks',
          id: unrelatedTask.id,
          user: devUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()

      // PM marks reportedTask completed -> both PM (creator, suppressed if actor) and devUser (reportedTo)
      const completedReportedTask = await payload.update({
        collection: 'tasks',
        id: reportedTask.id,
        data: {
          status: seededData.taskStatuses['completed'] as number,
        },
        user: pmUser,
        overrideAccess: false,
      })
      expect(completedReportedTask.completedAt).toBeDefined()

      const devCompletionNotifications = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { task: { equals: reportedTask.id } },
            { type: { equals: 'task_completed' } },
          ],
        },
        overrideAccess: true,
      })
      expect(devCompletionNotifications.totalDocs).toBe(1)

      // Dev marks sameCreatorAndReportedTask completed -> PM is both createdBy & reportedTo, should receive only 1 notification
      await payload.update({
        collection: 'tasks',
        id: sameCreatorAndReportedTask.id,
        data: {
          status: seededData.taskStatuses['completed'] as number,
        },
        user: devUser,
        overrideAccess: false,
      })

      const pmCompletionNotifications = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: pmUser.id } },
            { task: { equals: sameCreatorAndReportedTask.id } },
            { type: { equals: 'task_completed' } },
          ],
        },
        overrideAccess: true,
      })
      expect(pmCompletionNotifications.totalDocs).toBe(1)

      // Audit log includes reportedTo
      await processAuditJobs(payload)
      const auditLogs = await payload.find({
        collection: 'audit-logs',
        where: {
          and: [
            { module: { equals: 'tasks' } },
            { resourceId: { equals: String(reportedTask.id) } },
            { action: { equals: 'tasks.create' } },
          ],
        },
        overrideAccess: true,
      })
      expect(auditLogs.totalDocs).toBe(1)
      expect((auditLogs.docs[0].details as Record<string, unknown>)?.reportedTo).toBe(devUser.id)
    } finally {
      await payload.delete({
        collection: 'notifications',
        where: {
          task: { in: [reportedTask.id, sameCreatorAndReportedTask.id] },
        },
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'tasks',
        where: {
          id: { in: [reportedTask.id, unrelatedTask.id, sameCreatorAndReportedTask.id] },
        },
        overrideAccess: true,
      })
    }
  })

  it('supports task type (task, bug, feature) with default task, validation, and audit logging', async () => {
    const defaultTypeTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Default Type Task',
        slug: `default-type-${Date.now()}`,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'medium',
      },
      user: pmUser,
      overrideAccess: false,
    })

    const bugTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Fix Login Bug',
        slug: `bug-type-${Date.now()}`,
        type: 'bug',
        status: seededData.taskStatuses['todo'] as number,
        priority: 'high',
        description: createLexicalContent('Steps to reproduce bug'),
        assignee: devUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    const featureTask = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Add Quick RichText Task Composer',
        slug: `feature-type-${Date.now()}`,
        type: 'feature',
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'medium',
      },
      user: pmUser,
      overrideAccess: false,
    })

    try {
      expect(defaultTypeTask.type).toBe('task')
      expect(bugTask.type).toBe('bug')
      expect(featureTask.type).toBe('feature')

      await expect(
        payload.create({
          collection: 'tasks',
          data: {
            title: 'Invalid Type Task',
            slug: `invalid-type-${Date.now()}`,
            type: 'epic' as 'task',
            status: seededData.taskStatuses['todo'] as number,
            priority: 'low',
          },
          user: pmUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()

      await processAuditJobs(payload)
      const auditLogs = await payload.find({
        collection: 'audit-logs',
        where: {
          and: [
            { module: { equals: 'tasks' } },
            { resourceId: { equals: String(bugTask.id) } },
            { action: { equals: 'tasks.create' } },
          ],
        },
        overrideAccess: true,
      })
      expect(auditLogs.totalDocs).toBe(1)
      expect((auditLogs.docs[0].details as Record<string, unknown>)?.type).toBe('bug')
    } finally {
      await payload.delete({
        collection: 'tasks',
        where: {
          id: { in: [defaultTypeTask.id, bugTask.id, featureTask.id] },
        },
        overrideAccess: true,
      })
    }
  })
})
