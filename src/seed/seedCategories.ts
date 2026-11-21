import type { Payload } from 'payload'

export interface SeedCategoryDefinition {
  name: string
  slug: string
  description?: string
  color: string
  applicableTo: 'all' | 'projects' | 'tasks'
}

export const defaultCategories: SeedCategoryDefinition[] = [
  {
    name: 'Engineering',
    slug: 'engineering',
    description: 'Technical architecture, software development, and infrastructure',
    color: '#3B82F6',
    applicableTo: 'all',
  },
  {
    name: 'Product & Design',
    slug: 'product-design',
    description: 'Product roadmap, UX/UI design, and user research',
    color: '#8B5CF6',
    applicableTo: 'all',
  },
  {
    name: 'Marketing & Sales',
    slug: 'marketing-sales',
    description: 'Go-to-market, campaigns, client acquisition, and leads',
    color: '#EC4899',
    applicableTo: 'all',
  },
  {
    name: 'Operations',
    slug: 'operations',
    description: 'Internal operations, security, compliance, and IT',
    color: '#10B981',
    applicableTo: 'all',
  },
  {
    name: 'Bug / Defect',
    slug: 'bug-defect',
    description: 'Software defects, regressions, and urgent operational fixes',
    color: '#EF4444',
    applicableTo: 'tasks',
  },
  {
    name: 'Feature',
    slug: 'feature',
    description: 'New product features and functionality',
    color: '#6366F1',
    applicableTo: 'tasks',
  },
]

export async function seedCategories(payload: Payload): Promise<Record<string, string | number>> {
  const categoryDocs: Record<string, string | number> = {}

  for (const cat of defaultCategories) {
    const existing = await payload.find({
      collection: 'categories',
      where: {
        slug: {
          equals: cat.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      categoryDocs[cat.slug] = existing.docs[0].id
      await payload.update({
        collection: 'categories',
        id: existing.docs[0].id,
        data: {
          name: cat.name,
          description: cat.description,
          color: cat.color,
          applicableTo: cat.applicableTo,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'categories',
        data: cat,
        overrideAccess: true,
      })
      categoryDocs[cat.slug] = created.id
    }
  }

  return categoryDocs
}
