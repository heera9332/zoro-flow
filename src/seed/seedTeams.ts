import type { Payload } from 'payload'

export interface SeedTeamDefinition {
  name: string
  slug: string
  description: string
  status: 'active' | 'inactive'
}

export const defaultTeams: SeedTeamDefinition[] = [
  {
    name: 'Engineering',
    slug: 'engineering',
    description: 'Core product engineering, backend, frontend, and infrastructure team',
    status: 'active',
  },
  {
    name: 'Product & Design',
    slug: 'product-design',
    description: 'Product management, user research, and UI/UX design',
    status: 'active',
  },
  {
    name: 'Sales & Growth',
    slug: 'sales-growth',
    description: 'Inbound sales, client relationships, and business development',
    status: 'active',
  },
  {
    name: 'Operations',
    slug: 'operations',
    description: 'Human resources, finance, internal tooling, and administration',
    status: 'active',
  },
]

export async function seedTeams(payload: Payload): Promise<Record<string, string | number>> {
  const teamDocs: Record<string, string | number> = {}

  for (const team of defaultTeams) {
    const existing = await payload.find({
      collection: 'teams',
      where: {
        slug: {
          equals: team.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      teamDocs[team.slug] = existing.docs[0].id
    } else {
      const created = await payload.create({
        collection: 'teams',
        data: team,
        overrideAccess: true,
      })
      teamDocs[team.slug] = created.id
    }
  }

  return teamDocs
}
