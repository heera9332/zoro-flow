import { getPayload, type Payload, type TypedUser } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'
import config from '@/payload.config'
import { seedAll } from '@/seed/index'
import { getDashboardSummary } from '@/services/dashboardSummaryService'

describe('Dashboard Summary Service & RBAC Scoping', () => {
  let payload: Payload
  let adminUser: TypedUser
  let devUser: TypedUser
  let salesUser: TypedUser

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    const seededData = await seedAll(payload)

    adminUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser

    devUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['dev@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser

    salesUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['sales@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser
  })

  it('returns null modules for unauthenticated callers', async () => {
    const summary = await getDashboardSummary({ payload, user: null })
    expect(summary).toEqual({
      tasks: null,
      projects: null,
      teams: null,
    })
  })

  it('returns tasks, projects, and teams summaries for Super Admin', async () => {
    const summary = await getDashboardSummary({ payload, user: adminUser })

    expect(summary.tasks).not.toBeNull()
    expect(summary.projects).not.toBeNull()
    expect(summary.teams).not.toBeNull()

    expect(summary.tasks!.total).toBeGreaterThanOrEqual(5)
    expect(summary.tasks!.byStatus.map((s) => s.slug)).toEqual(
      expect.arrayContaining(['todo', 'in-progress', 'completed'])
    )
    expect(summary.projects!.total).toBeGreaterThanOrEqual(3)
    expect(summary.teams!.total).toBeGreaterThanOrEqual(4)
  })

  it('scopes Developer summary to accessible tasks and projects without leaking teams', async () => {
    const adminSummary = await getDashboardSummary({ payload, user: adminUser })
    const devSummary = await getDashboardSummary({ payload, user: devUser })

    expect(devSummary.tasks).not.toBeNull()
    expect(devSummary.projects).not.toBeNull()
    // Developer lacks teams.view in permission seed
    expect(devSummary.teams).toBeNull()

    expect(devSummary.tasks!.total).toBeLessThanOrEqual(adminSummary.tasks!.total)
    expect(devSummary.projects!.total).toBeLessThanOrEqual(adminSummary.projects!.total)
  })

  it('denies tasks, projects, and teams summaries for Sales Executive without view permissions', async () => {
    const salesSummary = await getDashboardSummary({ payload, user: salesUser })
    expect(salesSummary).toEqual({
      tasks: null,
      projects: null,
      teams: null,
    })
  })
})
