import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import {
  AuditLogs,
  Categories,
  Comments,
  Invitations,
  Media,
  NoteFolders,
  Notes,
  NotificationTemplateCategories,
  NotificationTemplates,
  Notifications,
  Permissions,
  Projects,
  RolePermissions,
  Roles,
  Tags,
  TaskSeries,
  TaskStatuses,
  Tasks,
  Teams,
  Users,
} from './collections'
import { defaultLexical } from './fields/defaultLexical'
import { generateRecurringTasksJob } from './jobs/generateRecurringTasksJob'
import { logAuditTask } from './jobs/logAuditTask'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const mailHost = process.env.MAIL_HOST
const mailPort = Number(process.env.MAIL_PORT || 465)
const isSecure = process.env.MAIL_ENCRYPTION === 'ssl' || mailPort === 465

export default buildConfig({
  
  admin: {
    user: Users.slug,
    autoLogin:
      process.env.NODE_ENV === 'development'
        ? {
            email: 'admin@zoroflow.com',
            prefillOnly: false,
          }
        : false,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      actions: ['@/collections/notifications/components/NotificationBell#NotificationBell'],
      afterLogin: ['@/components/auth/GoogleLoginSection#GoogleLoginSection'],
      beforeDashboard: ['@/components/dashboard/DashboardSummary#DashboardSummary'],
    },
  },
  collections: [
    Users,
    Invitations,
    Roles,
    Permissions,
    RolePermissions,
    Teams,
    Projects,
    Tasks,
    TaskSeries,
    TaskStatuses,
    NoteFolders,
    Notes,
    Categories,
    Tags,
    Comments,
    Notifications,
    NotificationTemplateCategories,
    NotificationTemplates,
    AuditLogs,
    Media,
  ],
  editor: defaultLexical,
  email: mailHost
    ? nodemailerAdapter({
        defaultFromAddress: process.env.MAIL_FROM_ADDRESS || 'noreply@example.com',
        defaultFromName: process.env.MAIL_FROM_NAME || 'ZoroFlow',
        skipVerify: true,
        transportOptions: {
          host: mailHost,
          port: mailPort,
          secure: isSecure,
          auth: {
            user: process.env.MAIL_USERNAME || '',
            pass: process.env.MAIL_PASSWORD || '',
          },
        },
      })
    : undefined,
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  jobs: {
    tasks: [logAuditTask, generateRecurringTasksJob],
    autoRun: [
      {
        queue: 'audit-logs',
        // Run every minute
        cron: '* * * * *',
      },
      {
        queue: 'default',
        // Run every minute
        cron: '* * * * *',
      },
    ],
  },
  sharp,
  plugins: [],
})
