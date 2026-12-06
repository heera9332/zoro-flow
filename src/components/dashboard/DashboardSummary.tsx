import Link from 'next/link'
import type { ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'
import React from 'react'
import { getDashboardSummary } from '@/services/dashboardSummaryService'
import './DashboardSummary.scss'

function formatShortDate(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatStatusName(value: string): string {
  return value
    .split(/[-_]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
}

export async function DashboardSummary(
  props: ServerProps
): Promise<React.ReactElement | null> {
  const { payload, permissions, user } = props
  if (!payload || !user?.id) {
    return null
  }

  const summary = await getDashboardSummary({
    payload,
    permissions,
    user,
  })

  if (!summary.tasks && !summary.projects && !summary.teams) {
    return null
  }

  const adminRoute = payload.config.routes.admin || '/admin'
  const tasksUrl = formatAdminURL({ adminRoute, path: '/collections/tasks' })
  const projectsUrl = formatAdminURL({ adminRoute, path: '/collections/projects' })
  const teamsUrl = formatAdminURL({ adminRoute, path: '/collections/teams' })

  const visiblePanelsCount = [summary.tasks, summary.projects, summary.teams].filter(Boolean).length

  return (
    <section aria-label="Workspace Summary" className="dashboard-summary">
      <div className="dashboard-summary__header">
        <div>
          <h2 className="dashboard-summary__heading">Workspace Summary</h2>
          <p className="dashboard-summary__subheading">
            Role-scoped overview of your tasks, teams, and projects
          </p>
        </div>
      </div>

      {/* Top KPI row */}
      <div className="dashboard-summary__kpis">
        {summary.tasks && (
          <Link className="dashboard-summary__kpi" href={tasksUrl} prefetch={false}>
            <span className="dashboard-summary__kpi-label">Total Tasks</span>
            <span className="dashboard-summary__kpi-value">{summary.tasks.total}</span>
            <span className="dashboard-summary__kpi-meta">
              {summary.tasks.myOpenCount} assigned to you ·{' '}
              <span
                className={
                  summary.tasks.overdueCount > 0 ? 'dashboard-summary__kpi-alert' : undefined
                }
              >
                {summary.tasks.overdueCount} overdue
              </span>
            </span>
          </Link>
        )}

        {summary.projects && (
          <Link className="dashboard-summary__kpi" href={projectsUrl} prefetch={false}>
            <span className="dashboard-summary__kpi-label">Projects</span>
            <span className="dashboard-summary__kpi-value">{summary.projects.total}</span>
            <span className="dashboard-summary__kpi-meta">
              {summary.projects.activeCount} active · {summary.projects.completedCount} completed
            </span>
          </Link>
        )}

        {summary.teams && (
          <Link className="dashboard-summary__kpi" href={teamsUrl} prefetch={false}>
            <span className="dashboard-summary__kpi-label">Teams</span>
            <span className="dashboard-summary__kpi-value">{summary.teams.total}</span>
            <span className="dashboard-summary__kpi-meta">
              {summary.teams.activeCount} active · {summary.teams.inactiveCount} inactive
            </span>
          </Link>
        )}
      </div>

      {/* Module summary panels */}
      <div
        className={`dashboard-summary__panels dashboard-summary__panels--cols-${visiblePanelsCount}`}
      >
        {summary.tasks && (
          <article className="dashboard-summary__panel" data-module="tasks">
            <header className="dashboard-summary__panel-header">
              <div>
                <h3 className="dashboard-summary__panel-title">Tasks</h3>
                <span className="dashboard-summary__panel-subtitle">
                  {summary.tasks.completedCount} completed of {summary.tasks.total}
                </span>
              </div>
              <Link className="dashboard-summary__panel-link" href={tasksUrl} prefetch={false}>
                Kanban &rarr;
              </Link>
            </header>

            <div className="dashboard-summary__chips">
              {summary.tasks.byStatus.map((stat) => (
                <span className="dashboard-summary__chip" key={stat.slug}>
                  <span
                    aria-hidden="true"
                    className="dashboard-summary__dot"
                    style={{ backgroundColor: stat.color }}
                  />
                  <span>{stat.label}</span>
                  <strong>{stat.count}</strong>
                </span>
              ))}
            </div>

            {summary.tasks.recent.length === 0 ? (
              <p className="dashboard-summary__empty">No tasks within your scope.</p>
            ) : (
              <ul className="dashboard-summary__list">
                {summary.tasks.recent.map((task) => {
                  const dueText = formatShortDate(task.dueDate)
                  const href = formatAdminURL({
                    adminRoute,
                    path: `/collections/tasks/${task.id}`,
                  })

                  return (
                    <li className="dashboard-summary__list-item" key={String(task.id)}>
                      <div className="dashboard-summary__item-main">
                        <Link className="dashboard-summary__item-title" href={href} prefetch={false}>
                          {task.title}
                        </Link>
                        <span className="dashboard-summary__item-meta">
                          {formatStatusName(task.status)} · {task.priority}
                          {task.projectName ? ` · ${task.projectName}` : ''}
                          {task.assigneeName ? ` · ${task.assigneeName}` : ''}
                        </span>
                      </div>
                      {dueText && (
                        <span
                          className={
                            task.overdue
                              ? 'dashboard-summary__badge dashboard-summary__badge--danger'
                              : 'dashboard-summary__badge'
                          }
                        >
                          {task.overdue ? `Overdue ${dueText}` : dueText}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </article>
        )}

        {summary.projects && (
          <article className="dashboard-summary__panel" data-module="projects">
            <header className="dashboard-summary__panel-header">
              <div>
                <h3 className="dashboard-summary__panel-title">Projects</h3>
                <span className="dashboard-summary__panel-subtitle">
                  {summary.projects.planningCount} planning · {summary.projects.onHoldCount} on hold
                </span>
              </div>
              <Link className="dashboard-summary__panel-link" href={projectsUrl} prefetch={false}>
                View all &rarr;
              </Link>
            </header>

            <div className="dashboard-summary__chips">
              <span className="dashboard-summary__chip">
                <span className="dashboard-summary__dot dashboard-summary__dot--warning" />
                <span>Active</span>
                <strong>{summary.projects.activeCount}</strong>
              </span>
              <span className="dashboard-summary__chip">
                <span className="dashboard-summary__dot dashboard-summary__dot--success" />
                <span>Completed</span>
                <strong>{summary.projects.completedCount}</strong>
              </span>
              <span className="dashboard-summary__chip">
                <span className="dashboard-summary__dot" />
                <span>Planning</span>
                <strong>{summary.projects.planningCount}</strong>
              </span>
            </div>

            {summary.projects.recent.length === 0 ? (
              <p className="dashboard-summary__empty">No projects within your scope.</p>
            ) : (
              <ul className="dashboard-summary__list">
                {summary.projects.recent.map((project) => {
                  const href = formatAdminURL({
                    adminRoute,
                    path: `/collections/projects/${project.id}`,
                  })

                  return (
                    <li className="dashboard-summary__list-item" key={String(project.id)}>
                      <div className="dashboard-summary__item-main">
                        <Link className="dashboard-summary__item-title" href={href} prefetch={false}>
                          {project.title}
                        </Link>
                        <span className="dashboard-summary__item-meta">
                          {formatStatusName(project.status)} · {project.priority}
                          {project.teamName ? ` · ${project.teamName}` : ''}
                        </span>
                      </div>
                      <span className="dashboard-summary__badge">{project.progress}%</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </article>
        )}

        {summary.teams && (
          <article className="dashboard-summary__panel" data-module="teams">
            <header className="dashboard-summary__panel-header">
              <div>
                <h3 className="dashboard-summary__panel-title">Teams</h3>
                <span className="dashboard-summary__panel-subtitle">
                  {summary.teams.activeCount} active teams
                </span>
              </div>
              <Link className="dashboard-summary__panel-link" href={teamsUrl} prefetch={false}>
                View all &rarr;
              </Link>
            </header>

            {summary.teams.items.length === 0 ? (
              <p className="dashboard-summary__empty">No teams found.</p>
            ) : (
              <ul className="dashboard-summary__list">
                {summary.teams.items.map((team) => {
                  const href = formatAdminURL({
                    adminRoute,
                    path: `/collections/teams/${team.id}`,
                  })

                  return (
                    <li className="dashboard-summary__list-item" key={String(team.id)}>
                      <div className="dashboard-summary__item-main">
                        <Link className="dashboard-summary__item-title" href={href} prefetch={false}>
                          {team.name}
                        </Link>
                        <span className="dashboard-summary__item-meta">
                          {team.managerName ? `Manager: ${team.managerName}` : 'No manager assigned'}
                        </span>
                      </div>
                      <span
                        className={
                          team.status === 'active'
                            ? 'dashboard-summary__badge dashboard-summary__badge--success'
                            : 'dashboard-summary__badge'
                        }
                      >
                        {team.status}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </article>
        )}
      </div>
    </section>
  )
}
