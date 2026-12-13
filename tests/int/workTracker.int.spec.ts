// @vitest-environment node
import { getPayload, type Payload, type PayloadRequest } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getRelationId } from '@/access/rbac'
import { workTrackerEndpoints } from '@/endpoints/work-tracker'
import { getWorkDate } from '@/endpoints/work-tracker/utils'
import type { User } from '@/payload-types'
import { processAuditJobs } from '@/services/auditService'
import { seedPermissions } from '@/seed/seedPermissions'

let payload: Payload

function getEndpoint(path: string, method: string) {
  const endpoint = workTrackerEndpoints.find(
    (e) => e.path === path && e.method?.toLowerCase() === method.toLowerCase(),
  )
  if (!endpoint) {
    throw new Error(`Work tracker endpoint ${method.toUpperCase()} ${path} not found`)
  }
  return endpoint as { handler: (req: PayloadRequest) => Promise<Response> }
}

function makeReq(
  user: User | null,
  url = 'http://localhost:3000/api/work-tracker/today',
): PayloadRequest {
  return {
    payload,
    user,
    url,
    context: {},
    headers: new Headers(),
  } as unknown as PayloadRequest
}

describe('Work Tracker Module (Attendance & Work Sessions)', () => {
  let superAdminRoleId: number
  let pmRoleId: number
  let devRoleId: number
  let emptyRoleId: number

  let teamAlphaId: number
  let teamBetaId: number

  let adminUser: User
  let pmAlphaUser: User
  let devAlphaUser: User
  let devBetaUser: User
  let noPermsUser: User
  let inactiveUser: User

  const createdUserIds: number[] = []
  const createdTeamIds: number[] = []
  const createdRoleIds: number[] = []

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await seedPermissions(payload)

    const rolesRes = await payload.find({
      collection: 'roles',
      where: {
        slug: {
          in: ['super-admin', 'project-manager', 'developer'],
        },
      },
      depth: 0,
      limit: 10,
      overrideAccess: true,
    })

    superAdminRoleId = rolesRes.docs.find((r) => r.slug === 'super-admin')!.id
    pmRoleId = rolesRes.docs.find((r) => r.slug === 'project-manager')!.id
    devRoleId = rolesRes.docs.find((r) => r.slug === 'developer')!.id

    const suffix = Date.now()

    const emptyRole = await payload.create({
      collection: 'roles',
      data: {
        name: `WT No Perms ${suffix}`,
        slug: `wt-no-perms-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    emptyRoleId = emptyRole.id
    createdRoleIds.push(emptyRoleId)

    const teamAlpha = await payload.create({
      collection: 'teams',
      data: {
        name: `WT Team Alpha ${suffix}`,
        slug: `wt-alpha-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    teamAlphaId = teamAlpha.id
    createdTeamIds.push(teamAlphaId)

    const teamBeta = await payload.create({
      collection: 'teams',
      data: {
        name: `WT Team Beta ${suffix}`,
        slug: `wt-beta-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    teamBetaId = teamBeta.id
    createdTeamIds.push(teamBetaId)

    const createTestUser = async (
      prefix: string,
      roleId: number,
      options?: { teams?: number[]; status?: 'active' | 'inactive' },
    ) => {
      const user = await payload.create({
        collection: 'users',
        data: {
          email: `wt-${prefix}-${suffix}@zoroflow.test`,
          password: 'Password123!',
          displayName: `WT ${prefix}`,
          roles: [roleId],
          teams: options?.teams ?? [],
          status: options?.status ?? 'active',
        },
        overrideAccess: true,
      })
      createdUserIds.push(user.id)
      return user
    }

    adminUser = await createTestUser('admin', superAdminRoleId)
    pmAlphaUser = await createTestUser('pm-alpha', pmRoleId, { teams: [teamAlphaId] })
    devAlphaUser = await createTestUser('dev-alpha', devRoleId, { teams: [teamAlphaId] })
    devBetaUser = await createTestUser('dev-beta', devRoleId, { teams: [teamBetaId] })
    noPermsUser = await createTestUser('noperms', emptyRoleId)
    inactiveUser = await createTestUser('inactive', devRoleId, {
      teams: [teamAlphaId],
      status: 'inactive',
    })
  })

  afterAll(async () => {
    try {
      await processAuditJobs(payload)
    } catch {}

    if (createdUserIds.length > 0) {
      try {
        await payload.delete({
          collection: 'work-sessions',
          where: { employee: { in: createdUserIds } },
          overrideAccess: true,
        })
      } catch {}
      try {
        await payload.delete({
          collection: 'attendance',
          where: { employee: { in: createdUserIds } },
          overrideAccess: true,
        })
      } catch {}
      for (const userId of createdUserIds) {
        try {
          await payload.delete({ collection: 'users', id: userId, overrideAccess: true })
        } catch {}
      }
    }

    for (const teamId of createdTeamIds) {
      try {
        await payload.delete({ collection: 'teams', id: teamId, overrideAccess: true })
      } catch {}
    }

    for (const roleId of createdRoleIds) {
      try {
        await payload.delete({ collection: 'roles', id: roleId, overrideAccess: true })
      } catch {}
    }
  })

  describe('Authentication & RBAC Enforcement on Endpoints', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const endpoints = [
        ['/work-tracker/today', 'get'],
        ['/work-tracker/sign-in', 'post'],
        ['/work-tracker/sign-off', 'post'],
        ['/work-tracker/history', 'get'],
      ] as const

      for (const [path, method] of endpoints) {
        const res = await getEndpoint(path, method).handler(makeReq(null))
        expect(res.status).toBe(401)
      }
    })

    it('rejects inactive users and users without work-tracker permissions with 403', async () => {
      const endpoints = [
        ['/work-tracker/today', 'get'],
        ['/work-tracker/sign-in', 'post'],
        ['/work-tracker/sign-off', 'post'],
        ['/work-tracker/history', 'get'],
      ] as const

      for (const actor of [inactiveUser, noPermsUser]) {
        for (const [path, method] of endpoints) {
          const res = await getEndpoint(path, method).handler(makeReq(actor))
          expect(res.status).toBe(403)
        }
      }
    })
  })

  describe('Sign-In, Duplicate Prevention, Sign-Off & Multi-Session Calculation', () => {
    it('allows employee sign-in, prevents duplicate active sign-in, and signs off cleanly', async () => {
      const signIn = getEndpoint('/work-tracker/sign-in', 'post')
      const signOff = getEndpoint('/work-tracker/sign-off', 'post')
      const today = getEndpoint('/work-tracker/today', 'get')

      // Initial today check before signing in
      const beforeRes = await today.handler(makeReq(devAlphaUser))
      expect(beforeRes.status).toBe(200)
      const beforeJson = (await beforeRes.json()) as {
        data: { isWorking: boolean; attendance: unknown; workDate: string }
      }
      expect(beforeJson.data.isWorking).toBe(false)
      expect(beforeJson.data.attendance).toBeNull()
      expect(beforeJson.data.workDate).toBe(getWorkDate())

      // Sign in
      const inRes = await signIn.handler(makeReq(devAlphaUser))
      expect(inRes.status).toBe(200)
      const inJson = (await inRes.json()) as {
        success: boolean
        data: { attendanceId: number; sessionId: number; workDate: string }
      }
      expect(inJson.success).toBe(true)
      expect(inJson.data.workDate).toBe(getWorkDate())

      // Duplicate sign-in must be prevented
      const dupRes = await signIn.handler(makeReq(devAlphaUser))
      expect(dupRes.status).toBe(409)

      // Today endpoint reflects active session
      const activeTodayRes = await today.handler(makeReq(devAlphaUser))
      expect(activeTodayRes.status).toBe(200)
      const activeTodayJson = (await activeTodayRes.json()) as {
        data: {
          isWorking: boolean
          activeSession: { id: number; status: string } | null
          sessions: Array<{ id: number }>
        }
      }
      expect(activeTodayJson.data.isWorking).toBe(true)
      expect(activeTodayJson.data.activeSession?.id).toBe(inJson.data.sessionId)
      expect(activeTodayJson.data.sessions).toHaveLength(1)

      // Sign off
      const outRes = await signOff.handler(makeReq(devAlphaUser))
      expect(outRes.status).toBe(200)
      const outJson = (await outRes.json()) as {
        success: boolean
        data: { sessionId: number; totalWorkingMinutes: number }
      }
      expect(outJson.success).toBe(true)
      expect(outJson.data.sessionId).toBe(inJson.data.sessionId)

      // Signing off again with no active session fails cleanly
      const secondOutRes = await signOff.handler(makeReq(devAlphaUser))
      expect(secondOutRes.status).toBe(404)
    })

    it('supports multiple sessions in one day and recalculates total working minutes accurately', async () => {
      const signIn = getEndpoint('/work-tracker/sign-in', 'post')
      const signOff = getEndpoint('/work-tracker/sign-off', 'post')
      const today = getEndpoint('/work-tracker/today', 'get')

      // Backdate session #1 for devBetaUser to 90 minutes ago -> 45 minutes ago (45 min)
      const workDate = getWorkDate()
      const now = Date.now()
      const s1Start = new Date(now - 90 * 60_000).toISOString()
      const s1End = new Date(now - 45 * 60_000).toISOString()

      const att = await payload.create({
        collection: 'attendance',
        data: {
          employee: devBetaUser.id,
          workDate,
          status: 'present',
          firstSignIn: s1Start,
          lastSignOut: s1End,
          totalWorkingMinutes: 45,
        },
        overrideAccess: true,
      })

      await payload.create({
        collection: 'work-sessions',
        data: {
          employee: devBetaUser.id,
          attendance: att.id,
          signInAt: s1Start,
          signOutAt: s1End,
          status: 'completed',
        },
        overrideAccess: true,
      })

      // Now devBetaUser starts session #2 via endpoint
      const s2InRes = await signIn.handler(makeReq(devBetaUser))
      expect(s2InRes.status).toBe(200)
      const s2InJson = (await s2InRes.json()) as {
        data: { attendanceId: number; sessionId: number }
      }
      expect(s2InJson.data.attendanceId).toBe(att.id)

      // Backdate session #2 signInAt by 30 minutes to test exact accumulation (45 + 30 = 75)
      await payload.update({
        collection: 'work-sessions',
        id: s2InJson.data.sessionId,
        data: {
          signInAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        },
        overrideAccess: true,
      })

      const s2OutRes = await signOff.handler(makeReq(devBetaUser))
      expect(s2OutRes.status).toBe(200)
      const s2OutJson = (await s2OutRes.json()) as {
        data: { totalWorkingMinutes: number }
      }
      expect(s2OutJson.data.totalWorkingMinutes).toBeGreaterThanOrEqual(74)
      expect(s2OutJson.data.totalWorkingMinutes).toBeLessThanOrEqual(76)

      // firstSignIn remains session #1's start; sessions list has 2 completed sessions
      const todayRes = await today.handler(makeReq(devBetaUser))
      const todayJson = (await todayRes.json()) as {
        data: {
          attendance: { firstSignIn: string; lastSignOut: string; totalWorkingMinutes: number }
          sessions: Array<{ status: string }>
        }
      }
      expect(todayJson.data.attendance.firstSignIn).toBe(s1Start)
      expect(todayJson.data.sessions).toHaveLength(2)
      expect(todayJson.data.sessions.every((s) => s.status === 'completed')).toBe(true)
    })
  })

  describe('PostgreSQL Integrity Constraints', () => {
    it('enforces unique (employee, workDate) on attendance and single active session per employee on work_sessions', async () => {
      const workDate = '2026-01-15'
      const att = await payload.create({
        collection: 'attendance',
        data: {
          employee: pmAlphaUser.id,
          workDate,
          status: 'present',
          totalWorkingMinutes: 0,
        },
        overrideAccess: true,
      })

      // Duplicate attendance for same employee + workDate must fail at DB level
      await expect(
        payload.create({
          collection: 'attendance',
          data: {
            employee: pmAlphaUser.id,
            workDate,
            status: 'present',
            totalWorkingMinutes: 0,
          },
          overrideAccess: true,
        }),
      ).rejects.toThrow()

      // First active session succeeds
      const active1 = await payload.create({
        collection: 'work-sessions',
        data: {
          employee: pmAlphaUser.id,
          attendance: att.id,
          signInAt: new Date().toISOString(),
          status: 'active',
        },
        overrideAccess: true,
      })

      // Second active session for same employee must fail due to partial unique index
      await expect(
        payload.create({
          collection: 'work-sessions',
          data: {
            employee: pmAlphaUser.id,
            attendance: att.id,
            signInAt: new Date().toISOString(),
            status: 'active',
          },
          overrideAccess: true,
        }),
      ).rejects.toThrow()

      // Clean up active session so pmAlphaUser isn't left active
      await payload.update({
        collection: 'work-sessions',
        id: active1.id,
        data: {
          signOutAt: new Date().toISOString(),
          status: 'completed',
        },
        overrideAccess: true,
      })
    })
  })

  describe('History & Team Attendance RBAC Scoping', () => {
    it('returns personal history for developers and blocks team/other-employee queries', async () => {
      const history = getEndpoint('/work-tracker/history', 'get')

      const ownRes = await history.handler(
        makeReq(devAlphaUser, 'http://localhost:3000/api/work-tracker/history?scope=own'),
      )
      expect(ownRes.status).toBe(200)
      const ownJson = (await ownRes.json()) as {
        data: {
          canViewTeam: boolean
          docs: Array<{ employee: { id: number } }>
        }
      }
      expect(ownJson.data.canViewTeam).toBe(false)
      expect(ownJson.data.docs.length).toBeGreaterThanOrEqual(1)
      expect(ownJson.data.docs.every((d) => d.employee.id === devAlphaUser.id)).toBe(true)

      // Developer cannot query team scope
      const teamRes = await history.handler(
        makeReq(devAlphaUser, 'http://localhost:3000/api/work-tracker/history?scope=team'),
      )
      expect(teamRes.status).toBe(403)

      // Developer cannot query another employeeId
      const otherRes = await history.handler(
        makeReq(
          devAlphaUser,
          `http://localhost:3000/api/work-tracker/history?employeeId=${devBetaUser.id}`,
        ),
      )
      expect(otherRes.status).toBe(403)
    })

    it('allows team-scoped managers to see teammates only, and super-admin to see all employees', async () => {
      const history = getEndpoint('/work-tracker/history', 'get')

      // PM in Team Alpha sees Team Alpha members (pmAlphaUser, devAlphaUser), NOT devBetaUser
      const pmRes = await history.handler(
        makeReq(
          pmAlphaUser,
          'http://localhost:3000/api/work-tracker/history?scope=team&limit=50',
        ),
      )
      expect(pmRes.status).toBe(200)
      const pmJson = (await pmRes.json()) as {
        data: {
          canViewTeam: boolean
          docs: Array<{ employee: { id: number } }>
        }
      }
      expect(pmJson.data.canViewTeam).toBe(true)
      const pmEmployeeIds = pmJson.data.docs.map((d) => d.employee.id)
      expect(pmEmployeeIds).toContain(devAlphaUser.id)
      expect(pmEmployeeIds).not.toContain(devBetaUser.id)

      // PM querying devBetaUser directly must be denied
      const pmBlockedRes = await history.handler(
        makeReq(
          pmAlphaUser,
          `http://localhost:3000/api/work-tracker/history?scope=team&employeeId=${devBetaUser.id}`,
        ),
      )
      expect(pmBlockedRes.status).toBe(403)

      // Super Admin sees all employees (both Team Alpha and Team Beta)
      const adminRes = await history.handler(
        makeReq(
          adminUser,
          'http://localhost:3000/api/work-tracker/history?scope=team&limit=50',
        ),
      )
      expect(adminRes.status).toBe(200)
      const adminJson = (await adminRes.json()) as {
        data: { docs: Array<{ employee: { id: number } }> }
      }
      const adminEmployeeIds = adminJson.data.docs.map((d) => d.employee.id)
      expect(adminEmployeeIds).toContain(devAlphaUser.id)
      expect(adminEmployeeIds).toContain(devBetaUser.id)
    })
  })

  describe('Direct Payload Collection Access Control', () => {
    it('prevents developers from tampering with attendance/work-sessions directly and isolates read scope', async () => {
      const devRead = await payload.find({
        collection: 'attendance',
        user: devAlphaUser,
        overrideAccess: false,
        limit: 50,
      })
      expect(
        devRead.docs.every((doc) => String(getRelationId(doc.employee)) === String(devAlphaUser.id)),
      ).toBe(true)

      // Developer cannot create/update/delete attendance directly
      await expect(
        payload.create({
          collection: 'attendance',
          data: {
            employee: devAlphaUser.id,
            workDate: '2026-02-01',
            status: 'present',
            totalWorkingMinutes: 480,
          },
          user: devAlphaUser,
          overrideAccess: false,
        }),
      ).rejects.toThrow(/Forbidden|not allowed/)

      await expect(
        payload.create({
          collection: 'work-sessions',
          data: {
            employee: devAlphaUser.id,
            attendance: devRead.docs[0].id,
            signInAt: new Date().toISOString(),
            status: 'active',
          },
          user: devAlphaUser,
          overrideAccess: false,
        }),
      ).rejects.toThrow(/Forbidden|not allowed/)

      // Inactive user and no-perms user cannot read attendance or work-sessions
      for (const actor of [inactiveUser, noPermsUser]) {
        await expect(
          payload.find({
            collection: 'attendance',
            user: actor,
            overrideAccess: false,
            limit: 1,
          }),
        ).rejects.toThrow(/Forbidden|not allowed/)
      }
    })
  })
})
