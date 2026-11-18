import 'dotenv/config'
import { getPayload, type Payload } from 'payload'
import config from '../payload.config'
import { seedPermissions } from './seedPermissions'
import { seedTeams } from './seedTeams'
import { seedUsers } from './seedUsers'
import { seedProjects } from './seedProjects'
import { seedTasks } from './seedTasks'
import { seedComments } from './seedComments'
import { seedNotifications } from './seedNotifications'
import { seedNotificationTemplateCategories } from './seedNotificationTemplateCategories'
import { seedNotificationTemplates } from './seedNotificationTemplates'

export async function seedAll(payload: Payload): Promise<{
  roles: Record<string, string | number>
  teams: Record<string, string | number>
  users: Record<string, string | number>
  projects: Record<string, string | number>
  tasks: Record<string, string | number>
  comments: Record<string, string | number>
  categories: Record<string, string | number>
  templates: Record<string, string | number>
  notifications: Record<string, string | number>
}> {
  payload.logger.info('Starting database seeding...')

  // 1. Seed Permissions, Roles, and Role-Permissions
  payload.logger.info('Seeding permissions, roles, and assignments...')
  const roleDocs = await seedPermissions(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(roleDocs).length} roles and all associated permissions.`)

  // 2. Seed Teams
  payload.logger.info('Seeding teams...')
  const teamDocs = await seedTeams(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(teamDocs).length} teams.`)

  // 3. Seed Users and assign Team Managers
  payload.logger.info('Seeding initial users and team managers...')
  const userDocs = await seedUsers(payload, roleDocs, teamDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(userDocs).length} initial users.`)

  // 4. Seed Projects
  payload.logger.info('Seeding default projects...')
  const projectDocs = await seedProjects(payload, teamDocs, userDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(projectDocs).length} sample projects.`)

  // 5. Seed Tasks
  payload.logger.info('Seeding default tasks...')
  const taskDocs = await seedTasks(payload, teamDocs, userDocs, projectDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(taskDocs).length} sample tasks.`)

  // 6. Seed Comments
  payload.logger.info('Seeding default comments...')
  const commentDocs = await seedComments(payload, userDocs, projectDocs, taskDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(commentDocs).length} sample comments.`)

  // 7. Seed Notification Template Categories (Preference and System Categories)
  payload.logger.info('Seeding notification template categories...')
  const categoryDocs = await seedNotificationTemplateCategories(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(categoryDocs).length} notification template categories.`)

  // 8. Seed Notification Templates with Placeholders
  payload.logger.info('Seeding notification templates with placeholders...')
  const templateDocs = await seedNotificationTemplates(payload, categoryDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(templateDocs).length} notification templates.`)

  // 9. Seed Notifications
  payload.logger.info('Seeding default notifications...')
  const notificationDocs = await seedNotifications(
    payload,
    userDocs,
    taskDocs,
    commentDocs,
    categoryDocs,
    templateDocs
  )
  payload.logger.info(`✓ Seeded ${Object.keys(notificationDocs).length} sample notifications.`)

  // 10. Record Audit Log
  const adminId = userDocs['admin@zoroflow.com']
  await payload.create({
    collection: 'audit-logs',
    data: {
      user: adminId ? (adminId as any) : undefined,
      action: 'system.seed',
      module: 'system',
      resourceId: 'initial-seed',
      details: {
        roles: Object.keys(roleDocs),
        teams: Object.keys(teamDocs),
        users: Object.keys(userDocs),
        projects: Object.keys(projectDocs),
        tasks: Object.keys(taskDocs),
        comments: Object.keys(commentDocs),
        categories: Object.keys(categoryDocs),
        templates: Object.keys(templateDocs),
        notifications: Object.keys(notificationDocs),
        timestamp: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
    },
    overrideAccess: true,
  })
  payload.logger.info('✓ Recorded system seed event in audit logs.')

  payload.logger.info('Seeding completed successfully!')

  return {
    roles: roleDocs,
    teams: teamDocs,
    users: userDocs,
    projects: projectDocs,
    tasks: taskDocs,
    comments: commentDocs,
    categories: categoryDocs,
    templates: templateDocs,
    notifications: notificationDocs,
  }
}

// Allow CLI execution directly
async function runStandalone() {
  try {
    const payload = await getPayload({ config: await config })
    await seedAll(payload)
    process.exit(0)
  } catch (error) {
    console.error('Error during database seed:', error)
    process.exit(1)
  }
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('seed/index.ts') || process.argv[1].endsWith('seed/index.js'))

if (isDirectRun) {
  void runStandalone()
}
