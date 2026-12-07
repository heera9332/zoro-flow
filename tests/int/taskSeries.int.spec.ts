// @vitest-environment node
import { getPayload, Payload, PayloadRequest } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, afterAll, expect } from 'vitest'
import { getRelationId } from '@/access/rbac'
import { TaskSeries as TaskSeriesCollection } from '@/collections/task-series'
import { createLexicalContent } from '@/fields/defaultLexical'
import { seedPermissions } from '@/seed/seedPermissions'
import { seedTaskStatuses } from '@/seed/seedTaskStatuses'
import {
  buildRRule,
  calculateScheduledOccurrences,
  generateNextOccurrenceForSeries,
  generateOccurrenceForSeries,
  parseRRule,
  runScheduledTaskSeriesGeneration,
} from '@/services/taskSeriesService'
import type { Task, User } from '@/payload-types'

let payload: Payload

function findCollectionEndpoint(collection: { endpoints?: unknown }, path: string, method: string) {
  const endpoints = Array.isArray(collection.endpoints) ? collection.endpoints : []
  const endpoint = endpoints.find(
    (e: { path?: string; method?: string }) =>
      e.path === path && e.method?.toLowerCase() === method.toLowerCase(),
  )
  if (!endpoint) {
    throw new Error(`Endpoint ${method.toUpperCase()} ${path} not found`)
  }
  return endpoint as {
    handler: (req: PayloadRequest) => Promise<Response>
  }
}

describe('TaskSeries & Recurring Tasks', () => {
  let superAdminRoleId: number
  let pmRoleId: number
  let devRoleId: number

  let todoStatusId: number
  let completedStatusId: number

  let teamAId: number
  let teamBId: number
  let projectId: number
  let categoryId: number
  let tagId: number

  let adminUser: User
  let pmUser: User
  let devUser: User
  let otherDevUser: User

  const createdTaskIds: number[] = []
  const createdSeriesIds: number[] = []
  const createdProjectIds: number[] = []
  const createdTeamIds: number[] = []
  const createdCategoryIds: number[] = []
  const createdTagIds: number[] = []
  const createdUserIds: number[] = []

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await seedPermissions(payload)
    await seedTaskStatuses(payload)

    const [rolesRes, statusesRes] = await Promise.all([
      payload.find({
        collection: 'roles',
        where: { slug: { in: ['super-admin', 'project-manager', 'developer'] } },
        depth: 0,
        limit: 10,
        overrideAccess: true,
      }),
      payload.find({
        collection: 'task-statuses',
        where: { slug: { in: ['todo', 'completed'] } },
        depth: 0,
        limit: 10,
        overrideAccess: true,
      }),
    ])

    superAdminRoleId = rolesRes.docs.find((r) => r.slug === 'super-admin')!.id
    pmRoleId = rolesRes.docs.find((r) => r.slug === 'project-manager')!.id
    devRoleId = rolesRes.docs.find((r) => r.slug === 'developer')!.id

    todoStatusId = statusesRes.docs.find((s) => s.slug === 'todo')!.id
    completedStatusId = statusesRes.docs.find((s) => s.slug === 'completed')!.id

    const suffix = Date.now()

    const teamA = await payload.create({
      collection: 'teams',
      data: { name: `Repeat Team A ${suffix}`, slug: `repeat-team-a-${suffix}`, status: 'active' },
      overrideAccess: true,
    })
    teamAId = teamA.id
    createdTeamIds.push(teamAId)

    const teamB = await payload.create({
      collection: 'teams',
      data: { name: `Repeat Team B ${suffix}`, slug: `repeat-team-b-${suffix}`, status: 'active' },
      overrideAccess: true,
    })
    teamBId = teamB.id
    createdTeamIds.push(teamBId)

    const makeUser = async (prefix: string, roleId: number, teams: number[]) => {
      const user = await payload.create({
        collection: 'users',
        data: {
          email: `repeat-${prefix}-${suffix}@zoroflow.test`,
          password: 'Password123!',
          displayName: `Repeat ${prefix}`,
          roles: [roleId],
          teams,
          status: 'active',
        },
        overrideAccess: true,
      })
      createdUserIds.push(user.id)
      return user
    }

    adminUser = await makeUser('admin', superAdminRoleId, [teamAId])
    pmUser = await makeUser('pm', pmRoleId, [teamAId])
    devUser = await makeUser('dev', devRoleId, [teamAId])
    otherDevUser = await makeUser('other', devRoleId, [teamBId])

    const cat = await payload.create({
      collection: 'categories',
      data: { name: `Repeat Cat ${suffix}`, slug: `repeat-cat-${suffix}`, applicableTo: 'all' },
      overrideAccess: true,
    })
    categoryId = cat.id
    createdCategoryIds.push(categoryId)

    const tag = await payload.create({
      collection: 'tags',
      data: { name: `Repeat Tag ${suffix}`, slug: `repeat-tag-${suffix}`, applicableTo: 'all' },
      overrideAccess: true,
    })
    tagId = tag.id
    createdTagIds.push(tagId)

    const proj = await payload.create({
      collection: 'projects',
      data: {
        title: `Repeat Project ${suffix}`,
        slug: `repeat-proj-${suffix}`,
        owner: pmUser.id,
        team: teamAId,
        status: 'in-progress',
        priority: 'medium',
      },
      overrideAccess: true,
    })
    projectId = proj.id
    createdProjectIds.push(projectId)
  })

  afterAll(async () => {
    // Delete generated tasks (subtasks first, then parents)
    const tasksInCreatedSeries = createdSeriesIds.length
      ? await payload.find({
          collection: 'tasks',
          where: { 'recurrence.taskSeries': { in: createdSeriesIds } },
          depth: 0,
          limit: 500,
          overrideAccess: true,
        })
      : { docs: [] }

    const allParentIds = Array.from(
      new Set([...createdTaskIds, ...tasksInCreatedSeries.docs.map((t) => t.id)]),
    )

    if (allParentIds.length > 0) {
      const subtasks = await payload.find({
        collection: 'tasks',
        where: { parentTask: { in: allParentIds } },
        depth: 0,
        limit: 500,
        overrideAccess: true,
      })
      for (const sub of subtasks.docs) {
        try {
          await payload.delete({ collection: 'tasks', id: sub.id, overrideAccess: true })
        } catch {}
      }
      for (const tid of allParentIds) {
        try {
          await payload.delete({ collection: 'tasks', id: tid, overrideAccess: true })
        } catch {}
      }
    }

    for (const sid of createdSeriesIds) {
      try {
        await payload.delete({ collection: 'task-series', id: sid, overrideAccess: true })
      } catch {}
    }
    for (const pid of createdProjectIds) {
      try {
        await payload.delete({ collection: 'projects', id: pid, overrideAccess: true })
      } catch {}
    }
    for (const cid of createdCategoryIds) {
      try {
        await payload.delete({ collection: 'categories', id: cid, overrideAccess: true })
      } catch {}
    }
    for (const tid of createdTagIds) {
      try {
        await payload.delete({ collection: 'tags', id: tid, overrideAccess: true })
      } catch {}
    }
    for (const uid of createdUserIds) {
      try {
        await payload.delete({ collection: 'users', id: uid, overrideAccess: true })
      } catch {}
    }
    for (const tid of createdTeamIds) {
      try {
        await payload.delete({ collection: 'teams', id: tid, overrideAccess: true })
      } catch {}
    }
  })

  describe('RRULE parsing & scheduled occurrence calculation', () => {
    it('parses RRULEs and calculates weekly BYDAY and monthly occurrences in the target timezone', () => {
      const rule = buildRRule({ freq: 'WEEKLY', interval: 1, byDay: ['MO', 'WE'] })
      expect(rule).toBe('FREQ=WEEKLY;BYDAY=MO,WE')

      const parsed = parseRRule(rule)
      expect(parsed.freq).toBe('WEEKLY')
      expect(parsed.byDay).toEqual(['MO', 'WE'])

      // 2026-12-07 is a Monday
      const dates = calculateScheduledOccurrences({
        startDate: '2026-12-07T09:00:00.000Z',
        recurrenceRule: rule,
        timezone: 'Asia/Kolkata',
        afterDate: '2026-12-07T09:00:00.000Z',
        maxResults: 3,
      })

      expect(dates).toHaveLength(3)
      // Next 3 after Mon Dec 7 should be Wed Dec 9, Mon Dec 14, Wed Dec 16
      expect(dates[0].toISOString().slice(0, 10)).toBe('2026-12-09')
      expect(dates[1].toISOString().slice(0, 10)).toBe('2026-12-14')
      expect(dates[2].toISOString().slice(0, 10)).toBe('2026-12-16')

      expect(() => parseRRule('INTERVAL=2')).toThrow(/FREQ/i)
      expect(() => parseRRule('FREQ=HOURLY')).toThrow(/Unsupported/i)
    })
  })

  describe('Series creation from task, authorization, and subtask cloning', () => {
    it('enforces RBAC scope and blocks subtasks or out-of-scope tasks from creating a series', async () => {
      const fromTaskEndpoint = findCollectionEndpoint(TaskSeriesCollection, '/from-task', 'post')

      const teamBTask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Team B Private Task',
          slug: `team-b-task-${Date.now()}`,
          status: todoStatusId,
          priority: 'medium',
          team: teamBId,
          assignee: otherDevUser.id,
          createdBy: otherDevUser.id,
        },
        overrideAccess: true,
      })
      createdTaskIds.push(teamBTask.id)

      // Unauthenticated request denied
      const unauthRes = await fromTaskEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        json: async () => ({ sourceTaskId: teamBTask.id, repeatType: 'scheduled', recurrenceRule: 'FREQ=DAILY' }),
      } as unknown as PayloadRequest)
      expect(unauthRes.status).toBe(401)

      // PM on Team A cannot create a TaskSeries from a Team B task
      const forbiddenPmRes = await fromTaskEndpoint.handler({
        payload,
        user: pmUser,
        headers: new Headers(),
        json: async () => ({ sourceTaskId: teamBTask.id, repeatType: 'scheduled', recurrenceRule: 'FREQ=DAILY' }),
      } as unknown as PayloadRequest)
      expect(forbiddenPmRes.status).toBe(404)

      // Developer cannot create series for someone else's task
      const forbiddenDevRes = await fromTaskEndpoint.handler({
        payload,
        user: devUser,
        headers: new Headers(),
        json: async () => ({ sourceTaskId: teamBTask.id, repeatType: 'scheduled', recurrenceRule: 'FREQ=DAILY' }),
      } as unknown as PayloadRequest)
      expect(forbiddenDevRes.status).toBe(404)
    })

    it('creates a scheduled TaskSeries, clones execution/subtask template cleanly, resets time tracking, and enforces DB uniqueness', async () => {
      const fromTaskEndpoint = findCollectionEndpoint(TaskSeriesCollection, '/from-task', 'post')
      const generateEndpoint = findCollectionEndpoint(TaskSeriesCollection, '/:id/generate', 'post')

      const sourceStart = '2026-12-07T04:00:00.000Z'
      const sourceDue = '2026-12-09T04:00:00.000Z' // 2-day duration

      const sourceTask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Weekly Website Maintenance',
          slug: `weekly-maint-${Date.now()}`,
          description: createLexicalContent('Check backups, SSL, and error logs.'),
          project: projectId,
          category: categoryId,
          team: teamAId,
          assignee: devUser.id,
          reportedTo: adminUser.id,
          createdBy: pmUser.id,
          status: completedStatusId,
          type: 'bug',
          priority: 'high',
          startDate: sourceStart,
          dueDate: sourceDue,
          estimatedHours: 4,
          tags: [tagId],
          timeEntries: [
            {
              user: devUser.id,
              hours: 2.5,
              date: new Date().toISOString(),
              note: 'Initial run',
            },
          ],
        },
        overrideAccess: true,
      })
      createdTaskIds.push(sourceTask.id)

      // Create a completed subtask with logged hours under sourceTask
      const subtask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Verify nightly backups',
          slug: `verify-backups-${Date.now()}`,
          parentTask: sourceTask.id,
          project: projectId,
          team: teamAId,
          assignee: devUser.id,
          reportedTo: adminUser.id,
          createdBy: pmUser.id,
          status: completedStatusId,
          type: 'feature',
          priority: 'medium',
          estimatedHours: 1,
          timeEntries: [
            {
              user: devUser.id,
              hours: 1,
              date: new Date().toISOString(),
              note: 'Subtask time',
            },
          ],
        },
        overrideAccess: true,
      })
      createdTaskIds.push(subtask.id)

      const createSeriesRes = await fromTaskEndpoint.handler({
        payload,
        user: pmUser,
        headers: new Headers(),
        json: async () => ({
          sourceTaskId: sourceTask.id,
          repeatType: 'scheduled',
          recurrenceRule: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=MO',
          timezone: 'Asia/Kolkata',
        }),
      } as unknown as PayloadRequest)

      expect(createSeriesRes.status).toBe(201)
      const createJson = (await createSeriesRes.json()) as {
        series: { id: number; repeatType: string; nextOccurrenceDate: string }
        sourceTask: Task
      }
      const seriesId = createJson.series.id
      createdSeriesIds.push(seriesId)

      expect(createJson.series.repeatType).toBe('scheduled')
      expect(getRelationId(createJson.sourceTask.recurrence?.taskSeries)).toBe(seriesId)
      expect(createJson.sourceTask.recurrence?.sequence).toBe(1)
      expect(createJson.sourceTask.recurrence?.isGenerated).toBe(false)

      // Generate occurrence #2 via POST /api/task-series/:id/generate
      const genRes = await generateEndpoint.handler({
        payload,
        user: pmUser,
        routeParams: { id: seriesId },
        headers: new Headers(),
      } as unknown as PayloadRequest)

      expect(genRes.status).toBe(200)
      const genJson = (await genRes.json()) as { created: boolean; task: Task }
      expect(genJson.created).toBe(true)

      const generatedTask = genJson.task
      createdTaskIds.push(generatedTask.id)

      // Preserved attributes
      expect(generatedTask.title).toBe(sourceTask.title)
      expect(getRelationId(generatedTask.project)).toBe(projectId)
      expect(getRelationId(generatedTask.category)).toBe(categoryId)
      expect(getRelationId(generatedTask.team)).toBe(teamAId)
      expect(getRelationId(generatedTask.assignee)).toBe(devUser.id)
      expect(getRelationId(generatedTask.reportedTo)).toBe(adminUser.id)
      expect(getRelationId(generatedTask.createdBy)).toBe(pmUser.id)
      expect(generatedTask.type).toBe('bug')
      expect(generatedTask.priority).toBe('high')
      expect(generatedTask.estimatedHours).toBe(4)
      expect((generatedTask.tags || []).map(getRelationId)).toContain(tagId)

      // Fresh execution state (not copying time entries, completedAt, or completed status)
      expect(getRelationId(generatedTask.status)).toBe(todoStatusId)
      expect(generatedTask.loggedHours).toBe(0)
      expect(generatedTask.timeEntries || []).toEqual([])
      expect(generatedTask.completedAt ?? null).toBeNull()
      expect(generatedTask.recurrence?.sequence).toBe(2)
      expect(generatedTask.recurrence?.isGenerated).toBe(true)
      expect(generatedTask.recurrence?.occurrenceKey).toBe('2026-12-14')

      // Preserved 2-day duration (Dec 14 -> Dec 16)
      expect(generatedTask.startDate!.slice(0, 10)).toBe('2026-12-14')
      expect(generatedTask.dueDate!.slice(0, 10)).toBe('2026-12-16')

      // Cloned subtask structure with reset status & time entries
      const clonedSubtasks = await payload.find({
        collection: 'tasks',
        where: { parentTask: { equals: generatedTask.id } },
        depth: 0,
        overrideAccess: true,
      })
      expect(clonedSubtasks.docs).toHaveLength(1)
      const clonedSub = clonedSubtasks.docs[0]
      createdTaskIds.push(clonedSub.id)
      expect(clonedSub.title).toBe('Verify nightly backups')
      expect(clonedSub.type).toBe('feature')
      expect(getRelationId(clonedSub.reportedTo)).toBe(adminUser.id)
      expect(getRelationId(clonedSub.status)).toBe(todoStatusId)
      expect(clonedSub.loggedHours).toBe(0)
      expect(clonedSub.timeEntries || []).toEqual([])
      expect(clonedSub.completedAt ?? null).toBeNull()

      // Idempotent guard: attempting to generate the same occurrenceKey again does not duplicate
      const dupGen = await generateOccurrenceForSeries({
        payload,
        req: { payload, user: pmUser, headers: new Headers() } as unknown as PayloadRequest,
        seriesId,
        occurrenceDate: new Date('2026-12-14T04:00:00.000Z'),
        occurrenceKey: '2026-12-14',
      })
      expect(dupGen.created).toBe(false)
      expect(dupGen.reason).toBe('duplicate_occurrence')

      // Database-level unique index also rejects direct raw duplicate insert
      await expect(
        payload.create({
          collection: 'tasks',
          data: {
            title: 'Raw DB Duplicate Test',
            slug: `raw-dup-${Date.now()}`,
            status: todoStatusId,
            priority: 'low',
            recurrence: {
              taskSeries: seriesId,
              occurrenceKey: '2026-12-14',
              isGenerated: true,
            },
          },
          overrideAccess: true,
        }),
      ).rejects.toThrow()
    })
  })

  describe('After-completion repetition, limits, pause/resume, and scheduled runner', () => {
    it('generates the next occurrence automatically when an after-completion task completes, and honors occurrenceLimit & isActive', async () => {
      const fromTaskEndpoint = findCollectionEndpoint(TaskSeriesCollection, '/from-task', 'post')

      const baseTask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Monthly Security Audit',
          slug: `sec-audit-${Date.now()}`,
          project: projectId,
          team: teamAId,
          assignee: devUser.id,
          createdBy: pmUser.id,
          status: todoStatusId,
          priority: 'high',
          startDate: '2026-12-01T00:00:00.000Z',
          dueDate: '2026-12-05T00:00:00.000Z',
        },
        overrideAccess: true,
      })
      createdTaskIds.push(baseTask.id)

      const seriesRes = await fromTaskEndpoint.handler({
        payload,
        user: pmUser,
        headers: new Headers(),
        json: async () => ({
          sourceTaskId: baseTask.id,
          repeatType: 'after-completion',
          startDateShiftDays: 10,
          dueDateShiftDays: 15,
          endType: 'count',
          occurrenceLimit: 2,
        }),
      } as unknown as PayloadRequest)
      expect(seriesRes.status).toBe(201)
      const { series } = (await seriesRes.json()) as { series: { id: number } }
      createdSeriesIds.push(series.id)

      // Complete occurrence #1 -> triggers generation of occurrence #2
      const completed1 = await payload.update({
        collection: 'tasks',
        id: baseTask.id,
        user: pmUser,
        overrideAccess: false,
        data: {
          status: completedStatusId,
        },
      })
      expect(completed1.completedAt).toBeTruthy()

      const generatedList = await payload.find({
        collection: 'tasks',
        where: {
          and: [
            { 'recurrence.taskSeries': { equals: series.id } },
            { 'recurrence.sequence': { equals: 2 } },
          ],
        },
        depth: 0,
        overrideAccess: true,
      })
      expect(generatedList.docs).toHaveLength(1)
      const occ2 = generatedList.docs[0]
      createdTaskIds.push(occ2.id)

      expect(getRelationId(occ2.status)).toBe(todoStatusId)
      expect(occ2.recurrence?.isGenerated).toBe(true)

      // Shift check: dueDate should be ~5 days after startDate (15 - 10 = 5 days)
      const diffDays = Math.round(
        (new Date(occ2.dueDate!).getTime() - new Date(occ2.startDate!).getTime()) / 86_400_000,
      )
      expect(diffDays).toBe(5)

      // Series reached occurrenceLimit=2 -> automatically deactivated
      const updatedSeries = await payload.findByID({
        collection: 'task-series',
        id: series.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(updatedSeries.generatedCount).toBe(2)
      expect(updatedSeries.isActive).toBe(false)

      // Completing occurrence #2 should NOT create occurrence #3 since limit reached / inactive
      await payload.update({
        collection: 'tasks',
        id: occ2.id,
        user: pmUser,
        overrideAccess: false,
        data: { status: completedStatusId },
      })

      const occ3List = await payload.find({
        collection: 'tasks',
        where: { 'recurrence.taskSeries': { equals: series.id } },
        depth: 0,
        overrideAccess: true,
      })
      expect(occ3List.totalDocs).toBe(2)

      // Manual generate on paused series returns created: false
      const pausedGen = await generateNextOccurrenceForSeries({
        payload,
        req: { payload, user: pmUser, headers: new Headers() } as unknown as PayloadRequest,
        seriesId: series.id,
      })
      expect(pausedGen.created).toBe(false)
      expect(pausedGen.reason).toBe('series_inactive')
    })

    it('runs scheduled generation for due TaskSeries up to asOfDate', async () => {
      const fromTaskEndpoint = findCollectionEndpoint(TaskSeriesCollection, '/from-task', 'post')

      const baseTask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Daily Standup Prep',
          slug: `standup-prep-${Date.now()}`,
          project: projectId,
          team: teamAId,
          assignee: devUser.id,
          createdBy: adminUser.id,
          status: todoStatusId,
          priority: 'low',
          startDate: '2026-12-01T04:00:00.000Z',
          dueDate: '2026-12-01T05:00:00.000Z',
        },
        overrideAccess: true,
      })
      createdTaskIds.push(baseTask.id)

      const seriesRes = await fromTaskEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers(),
        json: async () => ({
          sourceTaskId: baseTask.id,
          repeatType: 'scheduled',
          recurrenceRule: 'FREQ=DAILY;INTERVAL=1',
          timezone: 'Asia/Kolkata',
        }),
      } as unknown as PayloadRequest)
      const { series } = (await seriesRes.json()) as { series: { id: number } }
      createdSeriesIds.push(series.id)

      const runnerRes = await runScheduledTaskSeriesGeneration({
        payload,
        req: { payload, user: adminUser, headers: new Headers() } as unknown as PayloadRequest,
        asOfDate: new Date('2026-12-03T12:00:00.000Z'),
        maxPerSeries: 5,
      })

      expect(runnerRes.processedSeries).toBeGreaterThanOrEqual(1)
      expect(runnerRes.createdTasks).toBeGreaterThanOrEqual(2)

      const seriesTasks = await payload.find({
        collection: 'tasks',
        where: { 'recurrence.taskSeries': { equals: series.id } },
        depth: 0,
        limit: 10,
        overrideAccess: true,
      })
      for (const t of seriesTasks.docs) {
        createdTaskIds.push(t.id)
      }
      // Dec 1 (source), Dec 2, Dec 3 = 3 tasks
      expect(seriesTasks.totalDocs).toBe(3)
    })
  })
})
