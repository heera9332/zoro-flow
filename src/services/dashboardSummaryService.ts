import { createLocalReq, type Payload, type PayloadRequest, type SanitizedPermissions, type TypedUser } from 'payload'
import { isActiveUser, resolvePermission } from '@/access/rbac'
import { DEFAULT_TASK_COLUMNS } from '@/collections/tasks/constants'
import type { Project, Task, TaskStatus, Team } from '@/payload-types'

export interface TaskStatusCount {
  slug: string
  label: string
  color: string
  count: number
}

export interface TaskSummaryItem {
  id: string | number
  title: string
  status: string
  priority: string
  dueDate: string | null
  overdue: boolean
  projectName: string | null
  assigneeName: string | null
}

export interface TasksSummaryData {
  total: number
  myOpenCount: number
  overdueCount: number
  completedCount: number
  byStatus: TaskStatusCount[]
  recent: TaskSummaryItem[]
}

export interface ProjectSummaryItem {
  id: string | number
  title: string
  status: string
  priority: string
  progress: number
  teamName: string | null
  targetEndDate: string | null
}

export interface ProjectsSummaryData {
  total: number
  activeCount: number
  completedCount: number
  planningCount: number
  onHoldCount: number
  recent: ProjectSummaryItem[]
}

export interface TeamSummaryItem {
  id: string | number
  name: string
  status: string
  managerName: string | null
  description: string | null
}

export interface TeamsSummaryData {
  total: number
  activeCount: number
  inactiveCount: number
  items: TeamSummaryItem[]
}

export interface DashboardSummaryData {
  tasks: TasksSummaryData | null
  projects: ProjectsSummaryData | null
  teams: TeamsSummaryData | null
}

function getRelationLabel(rel: unknown): string | null {
  if (!rel || typeof rel !== 'object') return null
  const record = rel as {
    title?: string | null
    name?: string | null
    displayName?: string | null
    email?: string | null
  }
  return record.title || record.name || record.displayName || record.email || null
}

function getStartOfTodayIso(): string {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now.toISOString()
}

async function canReadCollection({
  collection,
  permissions,
  permissionSlug,
  req,
}: {
  collection: 'tasks' | 'projects' | 'teams'
  permissions?: SanitizedPermissions
  permissionSlug: string
  req: PayloadRequest
}): Promise<boolean> {
  if (permissions?.collections) {
    return Boolean(permissions.collections[collection]?.read)
  }

  const scope = await resolvePermission(req, permissionSlug)
  return scope !== null
}

async function loadTasksSummary({
  payload,
  req,
  user,
}: {
  payload: Payload
  req: PayloadRequest
  user: TypedUser
}): Promise<TasksSummaryData> {
  const todayIso = getStartOfTodayIso()
  const todayMs = new Date(todayIso).getTime()

  const statusesRes = await payload.find({
    collection: 'task-statuses',
    req,
    user,
    overrideAccess: false,
    depth: 0,
    limit: 100,
    sort: 'order',
  })

  const statusDocs: Array<{ id?: string | number; slug: string; label: string; color: string }> =
    statusesRes.docs.length > 0
      ? statusesRes.docs.map((doc: TaskStatus) => ({
          id: doc.id,
          slug: doc.slug,
          label: doc.name,
          color: doc.color || '#64748B',
        }))
      : DEFAULT_TASK_COLUMNS.map((c) => ({
          slug: c.value,
          label: c.label,
          color: c.color,
        }))

  const completedStatusId = statusDocs.find((d) => d.slug === 'completed')?.id

  const [totalRes, myOpenRes, overdueRes, recentRes, perStatusCounts] = await Promise.all([
    payload.count({
      collection: 'tasks',
      req,
      user,
      overrideAccess: false,
    }),
    payload.count({
      collection: 'tasks',
      req,
      user,
      overrideAccess: false,
      where: completedStatusId
        ? {
            and: [
              { assignee: { equals: user.id } },
              { status: { not_equals: completedStatusId } },
            ],
          }
        : { assignee: { equals: user.id } },
    }),
    payload.count({
      collection: 'tasks',
      req,
      user,
      overrideAccess: false,
      where: completedStatusId
        ? {
            and: [
              { status: { not_equals: completedStatusId } },
              { dueDate: { less_than: todayIso } },
            ],
          }
        : { dueDate: { less_than: todayIso } },
    }),
    payload.find({
      collection: 'tasks',
      req,
      user,
      overrideAccess: false,
      depth: 1,
      limit: 5,
      sort: '-updatedAt',
    }),
    Promise.all(
      statusDocs.map(async (s) => {
        if (!s.id) {
          return { slug: s.slug, label: s.label, color: s.color, count: 0 }
        }
        const res = await payload.count({
          collection: 'tasks',
          req,
          user,
          overrideAccess: false,
          where: {
            status: {
              equals: s.id,
            },
          },
        })
        return {
          slug: s.slug,
          label: s.label,
          color: s.color,
          count: res.totalDocs,
        }
      })
    ),
  ])

  const completedCount =
    perStatusCounts.find((s) => s.slug === 'completed')?.count ?? 0

  return {
    total: totalRes.totalDocs,
    myOpenCount: myOpenRes.totalDocs,
    overdueCount: overdueRes.totalDocs,
    completedCount,
    byStatus: perStatusCounts,
    recent: recentRes.docs.map((task: Task) => {
      const statusSlug =
        typeof task.status === 'object' && task.status !== null && 'slug' in task.status
          ? task.status.slug
          : statusDocs.find((s) => String(s.id) === String(task.status))?.slug || 'todo'
      const statusLabel =
        typeof task.status === 'object' && task.status !== null && 'name' in task.status
          ? task.status.name
          : statusSlug
      const dueMs = task.dueDate ? new Date(task.dueDate).getTime() : NaN
      const overdue =
        statusSlug !== 'completed' && Number.isFinite(dueMs) && dueMs < todayMs

      return {
        id: task.id,
        title: task.title,
        status: statusLabel,
        priority: task.priority,
        dueDate: task.dueDate || null,
        overdue,
        projectName: getRelationLabel(task.project),
        assigneeName: getRelationLabel(task.assignee),
      }
    }),
  }
}

async function loadProjectsSummary({
  payload,
  req,
  user,
}: {
  payload: Payload
  req: PayloadRequest
  user: TypedUser
}): Promise<ProjectsSummaryData> {
  const [totalRes, activeRes, completedRes, planningRes, onHoldRes, recentRes] = await Promise.all([
    payload.count({
      collection: 'projects',
      req,
      user,
      overrideAccess: false,
    }),
    payload.count({
      collection: 'projects',
      req,
      user,
      overrideAccess: false,
      where: {
        status: {
          in: ['in-progress', 'review'],
        },
      },
    }),
    payload.count({
      collection: 'projects',
      req,
      user,
      overrideAccess: false,
      where: {
        status: {
          equals: 'completed',
        },
      },
    }),
    payload.count({
      collection: 'projects',
      req,
      user,
      overrideAccess: false,
      where: {
        status: {
          equals: 'planning',
        },
      },
    }),
    payload.count({
      collection: 'projects',
      req,
      user,
      overrideAccess: false,
      where: {
        status: {
          equals: 'on-hold',
        },
      },
    }),
    payload.find({
      collection: 'projects',
      req,
      user,
      overrideAccess: false,
      depth: 1,
      limit: 5,
      sort: '-updatedAt',
    }),
  ])

  return {
    total: totalRes.totalDocs,
    activeCount: activeRes.totalDocs,
    completedCount: completedRes.totalDocs,
    planningCount: planningRes.totalDocs,
    onHoldCount: onHoldRes.totalDocs,
    recent: recentRes.docs.map((project: Project) => ({
      id: project.id,
      title: project.title,
      status: project.status,
      priority: project.priority,
      progress: typeof project.progress === 'number' ? project.progress : 0,
      teamName: getRelationLabel(project.team),
      targetEndDate: project.targetEndDate || null,
    })),
  }
}

async function loadTeamsSummary({
  payload,
  req,
  user,
}: {
  payload: Payload
  req: PayloadRequest
  user: TypedUser
}): Promise<TeamsSummaryData> {
  const [totalRes, activeRes, inactiveRes, listRes] = await Promise.all([
    payload.count({
      collection: 'teams',
      req,
      user,
      overrideAccess: false,
    }),
    payload.count({
      collection: 'teams',
      req,
      user,
      overrideAccess: false,
      where: {
        status: {
          equals: 'active',
        },
      },
    }),
    payload.count({
      collection: 'teams',
      req,
      user,
      overrideAccess: false,
      where: {
        status: {
          equals: 'inactive',
        },
      },
    }),
    payload.find({
      collection: 'teams',
      req,
      user,
      overrideAccess: false,
      depth: 1,
      limit: 5,
      sort: 'name',
    }),
  ])

  return {
    total: totalRes.totalDocs,
    activeCount: activeRes.totalDocs,
    inactiveCount: inactiveRes.totalDocs,
    items: listRes.docs.map((team: Team) => ({
      id: team.id,
      name: team.name,
      status: team.status,
      managerName: getRelationLabel(team.manager),
      description: team.description || null,
    })),
  }
}

/**
 * Fetches RBAC-scoped dashboard summaries for Tasks, Projects, and Teams.
 * Returns null per module if the current user is not authorized to read it.
 */
export async function getDashboardSummary({
  payload,
  permissions,
  user,
}: {
  payload: Payload
  permissions?: SanitizedPermissions
  user?: TypedUser | null
}): Promise<DashboardSummaryData> {
  if (!user?.id) {
    return {
      tasks: null,
      projects: null,
      teams: null,
    }
  }

  // Share one request context across all summary queries so RBAC resolution runs once.
  const sharedReq = await createLocalReq({ user }, payload)
  await isActiveUser(sharedReq)

  const [canTasks, canProjects, canTeams] = await Promise.all([
    canReadCollection({
      collection: 'tasks',
      permissions,
      permissionSlug: 'tasks.view',
      req: sharedReq,
    }),
    canReadCollection({
      collection: 'projects',
      permissions,
      permissionSlug: 'projects.view',
      req: sharedReq,
    }),
    canReadCollection({
      collection: 'teams',
      permissions,
      permissionSlug: 'teams.view',
      req: sharedReq,
    }),
  ])

  const [tasks, projects, teams] = await Promise.all([
    canTasks ? loadTasksSummary({ payload, req: sharedReq, user }) : Promise.resolve(null),
    canProjects ? loadProjectsSummary({ payload, req: sharedReq, user }) : Promise.resolve(null),
    canTeams ? loadTeamsSummary({ payload, req: sharedReq, user }) : Promise.resolve(null),
  ])

  return {
    tasks,
    projects,
    teams,
  }
}
