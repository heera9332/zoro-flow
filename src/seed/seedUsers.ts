import type { Payload } from 'payload'

export interface SeedUserConfig {
  email: string
  password?: string
  displayName: string
  roleSlug: string
  teamSlugs: string[]
  status: 'active' | 'inactive' | 'suspended'
  profile?: {
    firstName?: string
    lastName?: string
  }
}

export const defaultUsers: SeedUserConfig[] = [
  {
    email: 'admin@zoroflow.com',
    password: process.env.ADMIN_DEFAULT_PASSWORD || 'Password123!',
    displayName: 'Admin User',
    roleSlug: 'super-admin',
    teamSlugs: ['operations'],
    status: 'active',
    profile: {
      firstName: 'System',
      lastName: 'Administrator',
    },
  },
  {
    email: 'heera9331@gmail.com',
    password: process.env.ADMIN_DEFAULT_PASSWORD || 'Password123!',
    displayName: 'Heera Singh',
    roleSlug: 'super-admin',
    teamSlugs: ['operations'],
    status: 'active',
    profile: {
      firstName: 'Heera',
      lastName: 'Singh',
    },
  },
  {
    email: 'pm@zoroflow.com',
    password: process.env.PM_DEFAULT_PASSWORD || 'Password123!',
    displayName: 'Sarah Chen (PM)',
    roleSlug: 'project-manager',
    teamSlugs: ['engineering', 'product-design'],
    status: 'active',
    profile: {
      firstName: 'Sarah',
      lastName: 'Chen',
    },
  },
  {
    email: 'dev@zoroflow.com',
    password: process.env.DEV_DEFAULT_PASSWORD || 'Password123!',
    displayName: 'Alex Rivera (Dev)',
    roleSlug: 'developer',
    teamSlugs: ['engineering'],
    status: 'active',
    profile: {
      firstName: 'Alex',
      lastName: 'Rivera',
    },
  },
  {
    email: 'sales@zoroflow.com',
    password: process.env.SALES_DEFAULT_PASSWORD || 'Password123!',
    displayName: 'Marcus Vance (Sales)',
    roleSlug: 'sales-executive',
    teamSlugs: ['sales-growth'],
    status: 'active',
    profile: {
      firstName: 'Marcus',
      lastName: 'Vance',
    },
  },
  {
    email: 'support@zoroflow.com',
    password: process.env.SUPPORT_DEFAULT_PASSWORD || 'Password123!',
    displayName: 'Elena Rostova (Support)',
    roleSlug: 'support',
    teamSlugs: ['operations'],
    status: 'active',
    profile: {
      firstName: 'Elena',
      lastName: 'Rostova',
    },
  },
]

export async function seedUsers(
  payload: Payload,
  roleDocs: Record<string, string | number>,
  teamDocs: Record<string, string | number>
): Promise<Record<string, string | number>> {
  if (process.env.NODE_ENV === 'production') {
    const requiredPasswordVars = [
      'ADMIN_DEFAULT_PASSWORD',
      'PM_DEFAULT_PASSWORD',
      'DEV_DEFAULT_PASSWORD',
      'SALES_DEFAULT_PASSWORD',
      'SUPPORT_DEFAULT_PASSWORD',
    ]
    const missing = requiredPasswordVars.filter((key) => !process.env[key]?.trim())
    if (missing.length > 0) {
      throw new Error(
        `Refusing to seed users with default fallback passwords in production. Missing: ${missing.join(', ')}`,
      )
    }
  }

  const userDocs: Record<string, string | number> = {}

  for (const userConfig of defaultUsers) {
    const roleId = roleDocs[userConfig.roleSlug]
    const assignedTeamIds = userConfig.teamSlugs
      .map((slug) => teamDocs[slug])
      .filter((id): id is string | number => id !== undefined)

    const existing = await payload.find({
      collection: 'users',
      where: {
        email: {
          equals: userConfig.email,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      userDocs[userConfig.email] = existing.docs[0].id
      // Update missing roles or teams if necessary
      await payload.update({
        collection: 'users',
        id: existing.docs[0].id,
        data: {
          roles: roleId ? [roleId as any] : existing.docs[0].roles,
          teams: assignedTeamIds.length > 0 ? (assignedTeamIds as any) : existing.docs[0].teams,
          displayName: userConfig.displayName,
          status: userConfig.status,
          profile: userConfig.profile,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'users',
        data: {
          email: userConfig.email,
          password: userConfig.password,
          displayName: userConfig.displayName,
          roles: roleId ? [roleId as any] : [],
          teams: assignedTeamIds as any,
          status: userConfig.status,
          profile: userConfig.profile,
        },
        context: {
          skipNewJoineeNotifications: true,
        },
        overrideAccess: true,
      })
      userDocs[userConfig.email] = created.id
    }
  }

  // Assign designated managers to teams
  const managerAssignments: Record<string, string> = {
    engineering: 'pm@zoroflow.com',
    'product-design': 'pm@zoroflow.com',
    'sales-growth': 'sales@zoroflow.com',
    operations: userDocs['admin@zoroflow.com'] ? 'admin@zoroflow.com' : 'heera9331@gmail.com',
  }

  for (const [teamSlug, managerEmail] of Object.entries(managerAssignments)) {
    const teamId = teamDocs[teamSlug]
    const managerId = userDocs[managerEmail]

    if (teamId && managerId) {
      await payload.update({
        collection: 'teams',
        id: teamId,
        data: {
          manager: managerId as any,
        },
        overrideAccess: true,
      })
    }
  }

  return userDocs
}
