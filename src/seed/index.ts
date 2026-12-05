import 'dotenv/config'
import { getPayload, type Payload } from 'payload'
import config from '../payload.config'
import { seedPermissions } from './seedPermissions'
import { seedTeams } from './seedTeams'
import { seedUsers } from './seedUsers'
import { seedCategories } from './seedCategories'
import { seedTags } from './seedTags'
import { seedProjects } from './seedProjects'
import { seedTaskStatuses } from './seedTaskStatuses'
import { seedTasks } from './seedTasks'
import { seedComments } from './seedComments'
import { seedNotifications } from './seedNotifications'
import { seedNotificationTemplateCategories } from './seedNotificationTemplateCategories'
import { seedNotificationTemplates } from './seedNotificationTemplates'

export async function seedAll(payload: Payload): Promise<{
  roles: Record<string, string | number>
  teams: Record<string, string | number>
  users: Record<string, string | number>
  categories: Record<string, string | number>
  tags: Record<string, string | number>
  projects: Record<string, string | number>
  taskStatuses: Record<string, string | number>
  tasks: Record<string, string | number>
  comments: Record<string, string | number>
  notificationCategories: Record<string, string | number>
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

  // 4. Seed Categories
  payload.logger.info('Seeding workspace categories...')
  const categoryDocs = await seedCategories(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(categoryDocs).length} categories.`)

  // 5. Seed Tags
  payload.logger.info('Seeding workspace tags...')
  const tagDocs = await seedTags(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(tagDocs).length} tags.`)

  // 6. Seed Projects
  payload.logger.info('Seeding default projects...')
  const projectDocs = await seedProjects(payload, teamDocs, userDocs, categoryDocs, tagDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(projectDocs).length} sample projects.`)

  // 6.5 Seed Default Task Statuses
  payload.logger.info('Seeding default task statuses...')
  const taskStatusDocs = await seedTaskStatuses(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(taskStatusDocs).length} default task statuses.`)

  // 7. Seed Tasks
  payload.logger.info('Seeding default tasks...')
  const taskDocs = await seedTasks(
    payload,
    teamDocs,
    userDocs,
    projectDocs,
    categoryDocs,
    tagDocs,
    taskStatusDocs
  )
  payload.logger.info(`✓ Seeded ${Object.keys(taskDocs).length} sample tasks.`)

  // 8. Seed Comments
  payload.logger.info('Seeding default comments...')
  const commentDocs = await seedComments(payload, userDocs, projectDocs, taskDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(commentDocs).length} sample comments.`)

  // 9. Seed Notification Template Categories (Preference and System Categories)
  payload.logger.info('Seeding notification template categories...')
  const notifCategoryDocs = await seedNotificationTemplateCategories(payload)
  payload.logger.info(`✓ Seeded ${Object.keys(notifCategoryDocs).length} notification template categories.`)

  // 10. Seed Notification Templates with Placeholders
  payload.logger.info('Seeding notification templates with placeholders...')
  const templateDocs = await seedNotificationTemplates(payload, notifCategoryDocs)
  payload.logger.info(`✓ Seeded ${Object.keys(templateDocs).length} notification templates.`)

  // 11. Seed Notifications
  payload.logger.info('Seeding default notifications...')
  const notificationDocs = await seedNotifications(
    payload,
    userDocs,
    taskDocs,
    commentDocs,
    notifCategoryDocs,
    templateDocs
  )
  payload.logger.info(`✓ Seeded ${Object.keys(notificationDocs).length} sample notifications.`)

  // 12. Record Audit Log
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
        categories: Object.keys(categoryDocs),
        tags: Object.keys(tagDocs),
        projects: Object.keys(projectDocs),
        taskStatuses: Object.keys(taskStatusDocs),
        tasks: Object.keys(taskDocs),
        comments: Object.keys(commentDocs),
        notificationCategories: Object.keys(notifCategoryDocs),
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
    categories: categoryDocs,
    tags: tagDocs,
    projects: projectDocs,
    taskStatuses: taskStatusDocs,
    tasks: taskDocs,
    comments: commentDocs,
    notificationCategories: notifCategoryDocs,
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
