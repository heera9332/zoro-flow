import type { Payload } from 'payload'
import { createLexicalContent } from '../fields/defaultLexical'

export interface SeedTaskDefinition {
  title: string
  slug: string
  description: string
  projectSlug: string
  parentTaskSlug?: string
  status: 'todo' | 'in-progress' | 'completed'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  teamSlug: string
  assigneeEmail?: string
  creatorEmail: string
  estimatedHours?: number
  loggedHours?: number
  categorySlug?: string
  tagSlugs: string[]
  dueDateOffsetDays?: number
}

export const defaultTasks: SeedTaskDefinition[] = [
  {
    title: 'Set up dynamic RBAC database schema and permissions',
    slug: 'setup-dynamic-rbac-schema',
    description: 'Implement permission registry, roles, role-permissions join collection, and resource scope resolver',
    projectSlug: 'zoroflow-core',
    status: 'completed',
    priority: 'high',
    teamSlug: 'engineering',
    assigneeEmail: 'dev@zoroflow.com',
    creatorEmail: 'pm@zoroflow.com',
    estimatedHours: 16,
    loggedHours: 16,
    categorySlug: 'engineering',
    tagSlugs: ['rbac', 'security', 'backend'],
    dueDateOffsetDays: -2,
  },
  {
    title: 'Implement Tasks collection and scoped access control',
    slug: 'implement-tasks-collection',
    description: 'Build tasks collection with subtasks, time entries, comments, attachments, and server-side RBAC hooks',
    projectSlug: 'zoroflow-core',
    status: 'in-progress',
    priority: 'urgent',
    teamSlug: 'engineering',
    assigneeEmail: 'dev@zoroflow.com',
    creatorEmail: 'pm@zoroflow.com',
    estimatedHours: 8,
    loggedHours: 4,
    categorySlug: 'feature',
    tagSlugs: ['tasks', 'backend', 'phase3'],
    dueDateOffsetDays: 3,
  },
  {
    title: 'Design Kanban board and task transitions',
    slug: 'design-kanban-board',
    description: 'Subtask for task board drag-and-drop state transitions, order tracking, and filter presets',
    projectSlug: 'zoroflow-core',
    parentTaskSlug: 'implement-tasks-collection',
    status: 'todo',
    priority: 'medium',
    teamSlug: 'engineering',
    assigneeEmail: 'dev@zoroflow.com',
    creatorEmail: 'pm@zoroflow.com',
    estimatedHours: 6,
    loggedHours: 0,
    categorySlug: 'product-design',
    tagSlugs: ['kanban', 'frontend'],
    dueDateOffsetDays: 7,
  },
  {
    title: 'User interview synthesis for new onboarding flows',
    slug: 'onboarding-interview-synthesis',
    description: 'Synthesize feedback from enterprise trial users to identify drop-off friction points',
    projectSlug: 'customer-onboarding-redesign',
    status: 'in-progress',
    priority: 'medium',
    teamSlug: 'product-design',
    assigneeEmail: 'pm@zoroflow.com',
    creatorEmail: 'pm@zoroflow.com',
    estimatedHours: 12,
    loggedHours: 6,
    categorySlug: 'product-design',
    tagSlugs: ['research', 'onboarding'],
    dueDateOffsetDays: 5,
  },
  {
    title: 'Draft outreach email templates for enterprise prospects',
    slug: 'draft-enterprise-outreach-templates',
    description: 'Prepare high-conversion cold outreach sequences and demo scheduling follow-ups',
    projectSlug: 'q4-sales-campaign',
    status: 'in-progress',
    priority: 'high',
    teamSlug: 'sales-growth',
    assigneeEmail: 'sales@zoroflow.com',
    creatorEmail: 'sales@zoroflow.com',
    estimatedHours: 10,
    loggedHours: 5,
    categorySlug: 'marketing-sales',
    tagSlugs: ['sales', 'outreach', 'email'],
    dueDateOffsetDays: 4,
  },
]

export async function seedTasks(
  payload: Payload,
  teamDocs: Record<string, string | number>,
  userDocs: Record<string, string | number>,
  projectDocs: Record<string, string | number>,
  categoryDocs?: Record<string, string | number>,
  tagDocs?: Record<string, string | number>,
  taskStatusDocs?: Record<string, string | number>,
): Promise<Record<string, string | number>> {
  const taskDocs: Record<string, string | number> = {}
  const resolvedStatuses: Record<string, string | number> = { ...(taskStatusDocs || {}) }

  const getStatusId = async (slug: string): Promise<string | number | undefined> => {
    if (resolvedStatuses[slug]) return resolvedStatuses[slug]
    const found = await payload.find({
      collection: 'task-statuses',
      where: { slug: { equals: slug } },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })
    if (found.docs[0]) {
      resolvedStatuses[slug] = found.docs[0].id
      return found.docs[0].id
    }
    return undefined
  }

  for (const item of defaultTasks) {
    const teamId = teamDocs[item.teamSlug]
    const creatorId = userDocs[item.creatorEmail]
    const assigneeId = item.assigneeEmail ? userDocs[item.assigneeEmail] : undefined
    const projectId = projectDocs[item.projectSlug]
    const parentTaskId = item.parentTaskSlug ? taskDocs[item.parentTaskSlug] : undefined
    const categoryId = item.categorySlug && categoryDocs ? categoryDocs[item.categorySlug] : undefined
    const tagIds = item.tagSlugs && tagDocs
      ? item.tagSlugs
          .map((slug) => tagDocs[slug])
          .filter((id): id is string | number => id !== undefined)
      : []

    if (!creatorId) continue
    const statusId = await getStatusId(item.status)
    if (!statusId) continue

    const existing = await payload.find({
      collection: 'tasks',
      where: {
        slug: {
          equals: item.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    const dueDate = item.dueDateOffsetDays
      ? new Date(Date.now() + item.dueDateOffsetDays * 86400000).toISOString()
      : undefined

    if (existing.docs.length > 0) {
      taskDocs[item.slug] = existing.docs[0].id
      await payload.update({
        collection: 'tasks',
        id: existing.docs[0].id,
        data: {
          title: item.title,
          description: item.description ? createLexicalContent(item.description) : undefined,
          project: projectId ? (projectId as any) : undefined,
          parentTask: parentTaskId ? (parentTaskId as any) : undefined,
          status: statusId as any,
          priority: item.priority,
          team: teamId ? (teamId as any) : undefined,
          assignee: assigneeId ? (assigneeId as any) : undefined,
          createdBy: creatorId as any,
          category: categoryId ? (categoryId as any) : undefined,
          tags: tagIds.length > 0 ? (tagIds as any) : undefined,
          estimatedHours: item.estimatedHours,
          loggedHours: item.loggedHours ?? 0,
          dueDate,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'tasks',
        data: {
          title: item.title,
          slug: item.slug,
          description: item.description ? createLexicalContent(item.description) : undefined,
          project: projectId ? (projectId as any) : undefined,
          parentTask: parentTaskId ? (parentTaskId as any) : undefined,
          status: statusId as any,
          priority: item.priority,
          team: teamId ? (teamId as any) : undefined,
          assignee: assigneeId ? (assigneeId as any) : undefined,
          createdBy: creatorId as any,
          category: categoryId ? (categoryId as any) : undefined,
          tags: tagIds.length > 0 ? (tagIds as any) : undefined,
          estimatedHours: item.estimatedHours,
          loggedHours: item.loggedHours ?? 0,
          dueDate,
          completedAt: item.status === 'completed' ? new Date().toISOString() : undefined,
        },
        overrideAccess: true,
      })
      taskDocs[item.slug] = created.id
    }
  }

  return taskDocs
}
