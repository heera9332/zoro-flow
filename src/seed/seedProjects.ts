import type { Payload } from 'payload'
import { createLexicalContent } from '../fields/defaultLexical'

export interface SeedProjectDefinition {
  title: string
  slug: string
  description: string
  status: 'planning' | 'in-progress' | 'on-hold' | 'review' | 'completed' | 'archived'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  teamSlug: string
  ownerEmail: string
  memberEmails: string[]
  budget: number
  progress: number
  categorySlug?: string
  tagSlugs: string[]
}

export const defaultProjects: SeedProjectDefinition[] = [
  {
    title: 'ZoroFlow Platform Core',
    slug: 'zoroflow-core',
    description: 'Internal company management platform covering projects, tasks, teams, and dynamic RBAC',
    status: 'in-progress',
    priority: 'high',
    teamSlug: 'engineering',
    ownerEmail: 'pm@zoroflow.com',
    memberEmails: ['dev@zoroflow.com', 'pm@zoroflow.com'],
    budget: 50000,
    progress: 45,
    categorySlug: 'engineering',
    tagSlugs: ['core', 'engineering', 'rbac'],
  },
  {
    title: 'Customer Onboarding Redesign',
    slug: 'customer-onboarding-redesign',
    description: 'Design overhaul for client intake, self-service portals, and automated workflow triggers',
    status: 'planning',
    priority: 'medium',
    teamSlug: 'product-design',
    ownerEmail: 'pm@zoroflow.com',
    memberEmails: ['pm@zoroflow.com'],
    budget: 20000,
    progress: 15,
    categorySlug: 'product-design',
    tagSlugs: ['design', 'ui-ux', 'growth'],
  },
  {
    title: 'Q4 Enterprise Sales Campaign',
    slug: 'q4-sales-campaign',
    description: 'Targeted outreach and lead qualification pipeline for enterprise client acquisitions',
    status: 'in-progress',
    priority: 'urgent',
    teamSlug: 'sales-growth',
    ownerEmail: 'sales@zoroflow.com',
    memberEmails: ['sales@zoroflow.com'],
    budget: 35000,
    progress: 60,
    categorySlug: 'marketing-sales',
    tagSlugs: ['sales', 'leads', 'revenue'],
  },
]

export async function seedProjects(
  payload: Payload,
  teamDocs: Record<string, string | number>,
  userDocs: Record<string, string | number>,
  categoryDocs?: Record<string, string | number>,
  tagDocs?: Record<string, string | number>,
): Promise<Record<string, string | number>> {
  const projectDocs: Record<string, string | number> = {}

  for (const proj of defaultProjects) {
    const teamId = teamDocs[proj.teamSlug]
    const ownerId = userDocs[proj.ownerEmail]
    const memberIds = proj.memberEmails
      .map((email) => userDocs[email])
      .filter((id): id is string | number => id !== undefined)

    const categoryId = proj.categorySlug && categoryDocs ? categoryDocs[proj.categorySlug] : undefined
    const tagIds = proj.tagSlugs && tagDocs
      ? proj.tagSlugs
          .map((slug) => tagDocs[slug])
          .filter((id): id is string | number => id !== undefined)
      : []

    if (!ownerId) continue

    const existing = await payload.find({
      collection: 'projects',
      where: {
        slug: {
          equals: proj.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      projectDocs[proj.slug] = existing.docs[0].id
      await payload.update({
        collection: 'projects',
        id: existing.docs[0].id,
        data: {
          title: proj.title,
          description: proj.description ? createLexicalContent(proj.description) : undefined,
          status: proj.status,
          priority: proj.priority,
          team: teamId ? (teamId as any) : undefined,
          owner: ownerId as any,
          members: memberIds as any,
          category: categoryId ? (categoryId as any) : undefined,
          tags: tagIds.length > 0 ? (tagIds as any) : undefined,
          budget: proj.budget,
          progress: proj.progress,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'projects',
        data: {
          title: proj.title,
          slug: proj.slug,
          description: proj.description ? createLexicalContent(proj.description) : undefined,
          status: proj.status,
          priority: proj.priority,
          team: teamId ? (teamId as any) : undefined,
          owner: ownerId as any,
          members: memberIds as any,
          category: categoryId ? (categoryId as any) : undefined,
          tags: tagIds.length > 0 ? (tagIds as any) : undefined,
          budget: proj.budget,
          progress: proj.progress,
        },
        overrideAccess: true,
      })
      projectDocs[proj.slug] = created.id
    }
  }

  return projectDocs
}
