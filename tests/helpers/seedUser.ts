import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { seedPermissions } from '../../src/seed/seedPermissions.js'

export const testUser = {
  email: 'dev@payloadcms.com',
  password: 'test',
}

/**
 * Seeds a test user for e2e admin tests.
 */
export async function seedTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  // Seed permissions and roles first
  await seedPermissions(payload)

  const superAdminRole = (
    await payload.find({
      collection: 'roles',
      where: {
        slug: {
          equals: 'super-admin',
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })
  ).docs[0]

  // Delete existing test user if any
  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })

  // Create fresh test user with super-admin role
  await payload.create({
    collection: 'users',
    data: {
      ...testUser,
      roles: superAdminRole ? [superAdminRole.id as any] : [],
      status: 'active',
    },
  })
}

/**
 * Cleans up test user after tests
 */
export async function cleanupTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })
}
