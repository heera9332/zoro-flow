import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'

let payload: Payload

describe('Projects Collection & Authorization', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any
  let salesUser: any

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    // Seed permissions, roles, teams, users, and projects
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

  it('denies unauthenticated requests to read projects', async () => {
    await expect(
      payload.find({
        collection: 'projects',
        user: null as any,
        overrideAccess: false,
      })
    ).rejects.toThrow()
  })

  it('allows Super Admin to view all projects across all teams', async () => {
    const adminProjects = await payload.find({
      collection: 'projects',
      user: adminUser,
      overrideAccess: false,
    })
    expect(adminProjects.totalDocs).toBeGreaterThanOrEqual(3)
  })

  it('scopes Project Manager view to their assigned teams and own projects', async () => {
    // PM is on Engineering and Product & Design teams
    const pmProjects = await payload.find({
      collection: 'projects',
      user: pmUser,
      limit: 100,
      overrideAccess: false,
    })

    // Should include Engineering and Product projects, but NOT Sales Campaign (team: Sales & Growth)
    const slugs = pmProjects.docs.map((p) => p.slug)
    expect(slugs).toContain('zoroflow-core')
    expect(slugs).toContain('customer-onboarding-redesign')
    expect(slugs).not.toContain('q4-sales-campaign')
  })

  it('scopes Developer view to only their own projects', async () => {
    // Dev user has 'own' scope for projects.view
    // zoroflow-core owner is PM, so Dev should not see it as an owned project
    const devProjects = await payload.find({
      collection: 'projects',
      user: devUser,
      overrideAccess: false,
    })

    const slugs = devProjects.docs.map((p) => p.slug)
    expect(slugs).not.toContain('zoroflow-core')
    expect(slugs).not.toContain('q4-sales-campaign')

    // Now create a project owned by devUser
    const devOwnedProject = await payload.create({
      collection: 'projects',
      data: {
        title: 'Dev Personal Spike',
        slug: `dev-spike-${Date.now()}`,
        status: 'in-progress',
        priority: 'low',
        owner: devUser.id,
      },
      overrideAccess: true,
    })

    // Dev can now see their own project
    const updatedDevProjects = await payload.find({
      collection: 'projects',
      user: devUser,
      overrideAccess: false,
    })
    const updatedSlugs = updatedDevProjects.docs.map((p) => p.slug)
    expect(updatedSlugs).toContain(devOwnedProject.slug)
  })

  it('prevents reassignment if user has projects.update but lacks projects.assign permission', async () => {
    // Create a role with projects.view and projects.update, but without projects.assign
    const roleNoAssign = await payload.create({
      collection: 'roles',
      data: {
        name: 'Updater Without Assign',
        slug: `no-assign-${Date.now()}`,
        status: 'active',
      },
      overrideAccess: true,
    })

    const viewPerm = await payload.find({
      collection: 'permissions',
      where: { slug: { equals: 'projects.view' } },
      overrideAccess: true,
    })
    const updatePerm = await payload.find({
      collection: 'permissions',
      where: { slug: { equals: 'projects.update' } },
      overrideAccess: true,
    })

    await payload.create({
      collection: 'role-permissions',
      data: {
        role: roleNoAssign.id as any,
        scope: 'all',
        permissions: [viewPerm.docs[0].id as any, updatePerm.docs[0].id as any],
      },
      overrideAccess: true,
    })

    const updaterUser = await payload.create({
      collection: 'users',
      data: {
        email: `updater-${Date.now()}@example.com`,
        password: 'password123',
        status: 'active',
        roles: [roleNoAssign.id as any],
      },
      overrideAccess: true,
    })

    const targetProject = await payload.create({
      collection: 'projects',
      data: {
        title: 'Project For Reassignment Test',
        slug: `reassign-test-${Date.now()}`,
        status: 'planning',
        priority: 'low',
        owner: updaterUser.id,
      },
      overrideAccess: true,
    })

    // Attempting to reassign owner to pmUser without projects.assign permission should fail in hook
    await expect(
      payload.update({
        collection: 'projects',
        id: targetProject.id,
        data: {
          owner: pmUser.id,
        },
        user: updaterUser,
        overrideAccess: false,
      })
    ).rejects.toThrow('You do not have permission to assign or reassign projects')
  })

  it('allows Project Manager (with projects.assign) to assign or reassign project members', async () => {
    const project = await payload.find({
      collection: 'projects',
      where: { slug: { equals: 'zoroflow-core' } },
      overrideAccess: true,
    })
    const projId = project.docs[0].id

    // PM updating members
    const updated = await payload.update({
      collection: 'projects',
      id: projId,
      data: {
        members: [devUser.id],
      },
      user: pmUser,
      overrideAccess: false,
    })

    expect(updated).toBeDefined()
  })
})
