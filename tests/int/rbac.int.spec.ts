import { getPayload, Payload, PayloadRequest } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedPermissions } from '@/seed/seedPermissions'
import { resolvePermission, hasPermission, getScopeFilter } from '@/access/rbac'

let payload: Payload

describe('Dynamic RBAC Engine', () => {
  let superAdminRoleId: string | number
  let pmRoleId: string | number
  let devRoleId: string | number
  let inactiveRoleId: string | number

  let engineeringTeamId: string | number
  let marketingTeamId: string | number

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    // 1. Run idempotent seed
    await seedPermissions(payload)
    // Run second time to verify idempotency
    await seedPermissions(payload)

    // Retrieve created roles
    const roles = await payload.find({
      collection: 'roles',
      overrideAccess: true,
      limit: 100,
    })

    superAdminRoleId = roles.docs.find((r) => r.slug === 'super-admin')!.id
    pmRoleId = roles.docs.find((r) => r.slug === 'project-manager')!.id
    devRoleId = roles.docs.find((r) => r.slug === 'developer')!.id

    // Create an inactive role
    const existingInactive = await payload.find({
      collection: 'roles',
      where: { slug: { equals: 'contractor-inactive' } },
      overrideAccess: true,
    })

    if (existingInactive.docs.length > 0) {
      inactiveRoleId = existingInactive.docs[0].id
    } else {
      const inactiveRole = await payload.create({
        collection: 'roles',
        data: {
          name: 'Inactive Contractor',
          slug: 'contractor-inactive',
          status: 'inactive',
        },
        overrideAccess: true,
      })
      inactiveRoleId = inactiveRole.id

      // Assign tasks.view to this inactive role
      const perm = await payload.find({
        collection: 'permissions',
        where: { slug: { equals: 'tasks.view' } },
        overrideAccess: true,
      })
      if (perm.docs.length > 0) {
        await payload.create({
          collection: 'role-permissions',
          data: {
            role: inactiveRole.id as any,
            permissions: [perm.docs[0].id as any],
            scope: 'all',
          },
          overrideAccess: true,
        })
      }
    }

    // Create teams
    const engTeam = await payload.create({
      collection: 'teams',
      data: {
        name: 'Engineering',
        slug: `eng-${Date.now()}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    engineeringTeamId = engTeam.id

    const mktTeam = await payload.create({
      collection: 'teams',
      data: {
        name: 'Marketing',
        slug: `mkt-${Date.now()}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    marketingTeamId = mktTeam.id
  })

  it('denies unauthenticated requests', async () => {
    const fakeReq = {
      payload,
      user: null,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'projects.view')
    expect(scope).toBeNull()

    const allowed = await hasPermission(fakeReq, 'projects.view')
    expect(allowed).toBe(false)
  })

  it('denies user with inactive status', async () => {
    const inactiveUser = await payload.create({
      collection: 'users',
      data: {
        email: `inactive-${Date.now()}@example.com`,
        password: 'password123',
        status: 'inactive',
        roles: [superAdminRoleId as any],
      },
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: inactiveUser,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'projects.view')
    expect(scope).toBeNull()
  })

  it('denies permissions from inactive roles', async () => {
    const userWithInactiveRole = await payload.create({
      collection: 'users',
      data: {
        email: `user-inactive-role-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [inactiveRoleId as any],
      },
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: userWithInactiveRole,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'tasks.view')
    expect(scope).toBeNull()
  })

  it('resolves all scope for Super Admin', async () => {
    const adminUser = await payload.create({
      collection: 'users',
      data: {
        email: `admin-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [superAdminRoleId as any],
      },
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: adminUser,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'projects.view')
    expect(scope).toBe('all')

    const filter = await getScopeFilter(fakeReq, 'projects', 'all')
    expect(filter).toBe(true)
  })

  it('resolves team scope for Project Manager', async () => {
    const pmUser = await payload.create({
      collection: 'users',
      data: {
        email: `pm-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [pmRoleId as any],
        teams: [engineeringTeamId as any],
      },
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: pmUser,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'projects.view')
    expect(scope).toBe('team')

    const filter = await getScopeFilter(fakeReq, 'projects', scope!)
    expect(filter).not.toBe(true)
    // Should include team condition and own condition
    expect(JSON.stringify(filter)).toContain(String(engineeringTeamId))
    expect(JSON.stringify(filter)).toContain(String(pmUser.id))
  })

  it('resolves own scope for Developer', async () => {
    const devUser = await payload.create({
      collection: 'users',
      data: {
        email: `dev-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [devRoleId as any],
      },
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: devUser,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'tasks.view')
    expect(scope).toBe('own')

    const filter = await getScopeFilter(fakeReq, 'tasks', scope!)
    expect(filter).not.toBe(true)
    expect(JSON.stringify(filter)).toContain(String(devUser.id))
  })

  it('combines multiple roles additively with broadest scope winning (team > own)', async () => {
    // User with both Developer (own) and Project Manager (team)
    const hybridUser = await payload.create({
      collection: 'users',
      data: {
        email: `hybrid-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [devRoleId as any, pmRoleId as any],
        teams: [engineeringTeamId as any],
      },
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: hybridUser,
    } as unknown as PayloadRequest

    // Developer has 'tasks.view' with 'own', PM has 'tasks.view' with 'team'
    const scope = await resolvePermission(fakeReq, 'tasks.view')
    expect(scope).toBe('team')
  })

  it('prevents users from self-modifying their assigned roles', async () => {
    const regularUser = await payload.create({
      collection: 'users',
      data: {
        email: `regular-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [devRoleId as any],
      },
      overrideAccess: true,
    })

    // Simulate regular user attempting to update their own profile to add Super Admin role
    const updated = await payload.update({
      collection: 'users',
      id: regularUser.id,
      data: {
        roles: [superAdminRoleId as any],
        displayName: 'Hacked Name',
      },
      user: regularUser, // Running as regularUser, NOT overrideAccess
    })

    // Display name should update, but roles MUST remain original (privilege escalation blocked)
    expect(updated.displayName).toBe('Hacked Name')
    const roleIds = (updated.roles || []).map((r: any) => (typeof r === 'object' ? r.id : r))
    expect(roleIds).toContain(devRoleId)
    expect(roleIds).not.toContain(superAdminRoleId)
  })

  it('protects system roles from deletion', async () => {
    await expect(
      payload.delete({
        collection: 'roles',
        id: superAdminRoleId,
        overrideAccess: true,
      })
    ).rejects.toThrow('System roles cannot be deleted')
  })

  it('cascades role-permissions deletion for non-system roles and enforces roles.delete access', async () => {
    const perm = await payload.find({
      collection: 'permissions',
      where: { slug: { equals: 'tasks.view' } },
      overrideAccess: true,
    })

    const deletableRole = await payload.create({
      collection: 'roles',
      data: {
        name: 'Deletable Custom Role',
        slug: `deletable-role-${Date.now()}`,
        status: 'active',
      },
      overrideAccess: true,
    })

    const assignment = await payload.create({
      collection: 'role-permissions',
      data: {
        role: deletableRole.id,
        scope: 'own',
        permissions: [perm.docs[0].id],
      },
      overrideAccess: true,
    })

    const unauthorizedUser = await payload.create({
      collection: 'users',
      data: {
        email: `no-role-delete-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [devRoleId as any],
      },
      overrideAccess: true,
    })

    const authorizedAdmin = await payload.create({
      collection: 'users',
      data: {
        email: `role-delete-admin-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [superAdminRoleId as any],
      },
      overrideAccess: true,
    })

    try {
      // Denied when actor lacks roles.delete
      await expect(
        payload.delete({
          collection: 'roles',
          id: deletableRole.id,
          user: unauthorizedUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()

      // Assignment must still exist after denied delete
      const stillExists = await payload.findByID({
        collection: 'role-permissions',
        id: assignment.id,
        overrideAccess: true,
      })
      expect(stillExists.id).toBe(assignment.id)

      // Allowed when actor has roles.delete; cascades child role-permissions
      const deleted = await payload.delete({
        collection: 'roles',
        id: deletableRole.id,
        user: authorizedAdmin,
        overrideAccess: false,
      })
      expect(deleted.id).toBe(deletableRole.id)

      const remainingAssignments = await payload.find({
        collection: 'role-permissions',
        where: { role: { equals: deletableRole.id } },
        overrideAccess: true,
      })
      expect(remainingAssignments.totalDocs).toBe(0)
    } finally {
      await payload
        .delete({ collection: 'users', id: unauthorizedUser.id, overrideAccess: true })
        .catch(() => {})
      await payload
        .delete({ collection: 'users', id: authorizedAdmin.id, overrideAccess: true })
        .catch(() => {})
      await payload
        .delete({ collection: 'roles', id: deletableRole.id, overrideAccess: true })
        .catch(() => {})
    }
  })

  it('runs complete seedAll correctly and provisions seeded users and audit log', async () => {
    const { seedAll } = await import('@/seed/index')
    const result = await seedAll(payload)

    expect(result.roles).toHaveProperty('super-admin')
    expect(result.roles).toHaveProperty('sales-executive')
    expect(result.teams).toHaveProperty('engineering')
    expect(result.teams).toHaveProperty('sales-growth')
    expect(result.users).toHaveProperty('admin@zoroflow.com')
    expect(result.users).toHaveProperty('sales@zoroflow.com')

    // Verify sales user resolves leads.view
    const salesUser = await payload.findByID({
      collection: 'users',
      id: result.users['sales@zoroflow.com'],
      overrideAccess: true,
    })

    const fakeReq = {
      payload,
      user: salesUser,
    } as unknown as PayloadRequest

    const scope = await resolvePermission(fakeReq, 'leads.view')
    expect(scope).toBe('team')

    // Verify audit logs has system.seed
    const auditEvents = await payload.find({
      collection: 'audit-logs',
      where: { action: { equals: 'system.seed' } },
      overrideAccess: true,
    })
    expect(auditEvents.totalDocs).toBeGreaterThan(0)
  })
})
