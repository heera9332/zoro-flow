import type { Payload } from 'payload'

export interface SeedTagDefinition {
  name: string
  slug: string
  description?: string
  color: string
  applicableTo: 'all' | 'projects' | 'tasks'
}

export const defaultTags: SeedTagDefinition[] = [
  {
    name: 'RBAC',
    slug: 'rbac',
    description: 'Role-based access control and authorization',
    color: '#F59E0B',
    applicableTo: 'all',
  },
  {
    name: 'Security',
    slug: 'security',
    description: 'Security hardening, audit logging, and compliance',
    color: '#EF4444',
    applicableTo: 'all',
  },
  {
    name: 'Backend',
    slug: 'backend',
    description: 'Server-side API, database, and business logic',
    color: '#3B82F6',
    applicableTo: 'all',
  },
  {
    name: 'Frontend',
    slug: 'frontend',
    description: 'Client UI, components, and client-side interactions',
    color: '#06B6D4',
    applicableTo: 'all',
  },
  {
    name: 'UI/UX',
    slug: 'ui-ux',
    description: 'User interface design, mockups, and interaction patterns',
    color: '#8B5CF6',
    applicableTo: 'all',
  },
  {
    name: 'Growth',
    slug: 'growth',
    description: 'Product growth, marketing initiatives, and conversions',
    color: '#10B981',
    applicableTo: 'all',
  },
  {
    name: 'Leads',
    slug: 'leads',
    description: 'Sales leads and customer prospecting',
    color: '#F97316',
    applicableTo: 'all',
  },
  {
    name: 'Sales',
    slug: 'sales',
    description: 'Direct sales, outreach sequences, and deal closing',
    color: '#F43F5E',
    applicableTo: 'all',
  },
  {
    name: 'Core',
    slug: 'core',
    description: 'Foundational framework and platform infrastructure',
    color: '#64748B',
    applicableTo: 'projects',
  },
  {
    name: 'Engineering',
    slug: 'engineering',
    description: 'Engineering department initiatives',
    color: '#2563EB',
    applicableTo: 'projects',
  },
  {
    name: 'Design',
    slug: 'design',
    description: 'Design system and asset creation',
    color: '#7C3AED',
    applicableTo: 'all',
  },
  {
    name: 'Revenue',
    slug: 'revenue',
    description: 'Revenue generation and contract pipelines',
    color: '#059669',
    applicableTo: 'projects',
  },
  {
    name: 'Tasks',
    slug: 'tasks',
    description: 'Task management engine and workflows',
    color: '#84CC16',
    applicableTo: 'tasks',
  },
  {
    name: 'Kanban',
    slug: 'kanban',
    description: 'Kanban boards and drag-and-drop state transitions',
    color: '#A855F7',
    applicableTo: 'tasks',
  },
  {
    name: 'Research',
    slug: 'research',
    description: 'User research and discovery synthesis',
    color: '#14B8A6',
    applicableTo: 'tasks',
  },
  {
    name: 'Onboarding',
    slug: 'onboarding',
    description: 'Client and employee onboarding flows',
    color: '#EAB308',
    applicableTo: 'all',
  },
  {
    name: 'Email',
    slug: 'email',
    description: 'Email templates, notifications, and campaigns',
    color: '#6366F1',
    applicableTo: 'tasks',
  },
  {
    name: 'Outreach',
    slug: 'outreach',
    description: 'Cold outreach campaigns and discovery calls',
    color: '#D97706',
    applicableTo: 'tasks',
  },
  {
    name: 'Phase 3',
    slug: 'phase3',
    description: 'Phase 3 Core Workspace milestones',
    color: '#475569',
    applicableTo: 'tasks',
  },
]

export async function seedTags(payload: Payload): Promise<Record<string, string | number>> {
  const tagDocs: Record<string, string | number> = {}

  for (const tag of defaultTags) {
    const existing = await payload.find({
      collection: 'tags',
      where: {
        slug: {
          equals: tag.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      tagDocs[tag.slug] = existing.docs[0].id
      await payload.update({
        collection: 'tags',
        id: existing.docs[0].id,
        data: {
          name: tag.name,
          description: tag.description,
          color: tag.color,
          applicableTo: tag.applicableTo,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'tags',
        data: tag,
        overrideAccess: true,
      })
      tagDocs[tag.slug] = created.id
    }
  }

  return tagDocs
}
