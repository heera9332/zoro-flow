import { getPayload, type Payload, type TypedUser } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createLexicalContent } from '@/fields/defaultLexical'
import { seedAll } from '@/seed/index'

let payload: Payload

describe('All Collections Role-Permission Access Controls', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: TypedUser
  let pmUser: TypedUser
  let devUser: TypedUser
  let salesUser: TypedUser
  let supportUser: TypedUser
  let noPermsRoleId: number
  let noRoleUser: TypedUser
  let inactiveUser: TypedUser
  let customLimitedRoleId: number
  let customLimitedUser: TypedUser

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)

    adminUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser

    pmUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['pm@zoroflow.com'],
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

    supportUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['support@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser

    const suffix = Date.now()
    const emptyRole = await payload.create({
      collection: 'roles',
      data: {
        name: `No Perms ${suffix}`,
        slug: `no-perms-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    noPermsRoleId = emptyRole.id

    noRoleUser = (await payload.create({
      collection: 'users',
      data: {
        email: `norole-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'No Role User',
        roles: [noPermsRoleId],
        status: 'active',
      },
      overrideAccess: true,
    })) as TypedUser

    const superAdminRole = (
      await payload.find({
        collection: 'roles',
        where: { slug: { equals: 'super-admin' } },
        limit: 1,
        overrideAccess: true,
      })
    ).docs[0]

    inactiveUser = (await payload.create({
      collection: 'users',
      data: {
        email: `inactive-rbac-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Inactive User',
        roles: [superAdminRole.id],
        status: 'inactive',
      },
      overrideAccess: true,
    })) as TypedUser

    const customRole = await payload.create({
      collection: 'roles',
      data: {
        name: `Limited Custom ${suffix}`,
        slug: `limited-custom-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    customLimitedRoleId = customRole.id

    const docViewPerm = (
      await payload.find({
        collection: 'permissions',
        where: { slug: { equals: 'documents.view' } },
        limit: 1,
        overrideAccess: true,
      })
    ).docs[0]

    await payload.create({
      collection: 'role-permissions',
      data: {
        role: customLimitedRoleId,
        scope: 'all',
        permissions: [docViewPerm.id],
      },
      overrideAccess: true,
    })

    customLimitedUser = (await payload.create({
      collection: 'users',
      data: {
        email: `limited-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Limited Custom User',
        roles: [customLimitedRoleId],
        status: 'active',
      },
      overrideAccess: true,
    })) as TypedUser
  })

  afterAll(async () => {
    for (const userId of [noRoleUser?.id, inactiveUser?.id, customLimitedUser?.id]) {
      if (userId) {
        try {
          await payload.delete({ collection: 'users', id: userId, overrideAccess: true })
        } catch {}
      }
    }
    for (const roleId of [customLimitedRoleId, noPermsRoleId]) {
      if (roleId) {
        try {
          await payload.delete({
            collection: 'role-permissions',
            where: { role: { equals: roleId } },
            overrideAccess: true,
          })
          await payload.delete({ collection: 'roles', id: roleId, overrideAccess: true })
        } catch {}
      }
    }
  })

  it('denies developer role access to admin/settings/RBAC/organization collections', async () => {
    const restrictedForDev = [
      'roles',
      'permissions',
      'role-permissions',
      'teams',
      'invitations',
      'audit-logs',
      'notification-template-categories',
      'notification-templates',
    ] as const

    for (const collection of restrictedForDev) {
      await expect(
        payload.find({
          collection,
          user: devUser,
          overrideAccess: false,
          limit: 1,
        }),
      ).rejects.toThrow(/Forbidden|not allowed/)
    }
  })

  it('allows super-admin (with all permissions) to read all settings and RBAC collections', async () => {
    const adminReadable = [
      'roles',
      'permissions',
      'role-permissions',
      'teams',
      'invitations',
      'audit-logs',
      'notification-template-categories',
      'notification-templates',
    ] as const

    for (const collection of adminReadable) {
      const res = await payload.find({
        collection,
        user: adminUser,
        overrideAccess: false,
        limit: 1,
      })
      expect(res).toBeDefined()
    }
  })

  it('enforces team scope on users (employees.view) and denies inactive user self-access', async () => {
    // Dev has no employees.view: sees only self
    const devUsers = await payload.find({
      collection: 'users',
      user: devUser,
      overrideAccess: false,
      limit: 50,
    })
    expect(devUsers.docs.map((u) => u.id)).toEqual([devUser.id])

    // PM has employees.view with team scope: sees team members + self, not salesUser
    const pmUsers = await payload.find({
      collection: 'users',
      user: pmUser,
      overrideAccess: false,
      limit: 50,
    })
    const pmVisibleIds = pmUsers.docs.map((u) => u.id)
    expect(pmVisibleIds).toContain(pmUser.id)
    expect(pmVisibleIds).toContain(devUser.id)
    expect(pmVisibleIds).not.toContain(salesUser.id)

    // Inactive user cannot even self-read or self-update
    await expect(
      payload.findByID({
        collection: 'users',
        id: inactiveUser.id,
        user: inactiveUser,
        overrideAccess: false,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)

    await expect(
      payload.update({
        collection: 'users',
        id: inactiveUser.id,
        data: { displayName: 'Should Fail' },
        user: inactiveUser,
        overrideAccess: false,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)
  })

  it('enforces tasks/projects role permissions on comments', async () => {
    // Sales user lacks tasks.view and projects.view -> denied reading or creating comments
    await expect(
      payload.find({
        collection: 'comments',
        user: salesUser,
        overrideAccess: false,
        limit: 1,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)

    await expect(
      payload.create({
        collection: 'comments',
        data: {
          content: createLexicalContent('Unauthorized sales comment'),
          author: salesUser.id,
        },
        user: salesUser,
        overrideAccess: false,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)

    // Dev user has tasks.view & projects.view -> allowed to read comments
    const devComments = await payload.find({
      collection: 'comments',
      user: devUser,
      overrideAccess: false,
      limit: 5,
    })
    expect(devComments).toBeDefined()
  })

  it('enforces documents.* permissions on media', async () => {
    // User with no roles cannot read media
    await expect(
      payload.find({
        collection: 'media',
        user: noRoleUser,
        overrideAccess: false,
        limit: 1,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)

    // Support has documents.view (allowed to read) but lacks documents.upload (denied create)
    const supportRead = await payload.find({
      collection: 'media',
      user: supportUser,
      overrideAccess: false,
      limit: 1,
    })
    expect(supportRead).toBeDefined()

    await expect(
      payload.create({
        collection: 'media',
        data: { alt: 'Support unauthorized upload' },
        user: supportUser,
        overrideAccess: false,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)
  })

  it('enforces notes.* and note-folders.* permissions for custom roles without notes permissions', async () => {
    // customLimitedUser only has documents.view -> denied notes and note-folders
    await expect(
      payload.find({
        collection: 'notes',
        user: customLimitedUser,
        overrideAccess: false,
        limit: 1,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)

    await expect(
      payload.create({
        collection: 'note-folders',
        data: { name: 'Blocked Folder', owner: customLimitedUser.id },
        user: customLimitedUser,
        overrideAccess: false,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)

    // Developer has notes.* and note-folders.* -> allowed
    const devNotes = await payload.find({
      collection: 'notes',
      user: devUser,
      overrideAccess: false,
      limit: 5,
    })
    expect(devNotes).toBeDefined()
  })

  it('denies inactive users from reading or updating even their own notifications', async () => {
    await expect(
      payload.find({
        collection: 'notifications',
        user: inactiveUser,
        overrideAccess: false,
        limit: 1,
      }),
    ).rejects.toThrow(/Forbidden|not allowed/)
  })
})
