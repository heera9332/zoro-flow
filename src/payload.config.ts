import { postgresAdapter } from '@payloadcms/db-postgres'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { s3Storage } from '@payloadcms/storage-s3'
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
import { sendNotificationEmailTask } from './jobs/sendNotificationEmailTask'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const mailHost = process.env.MAIL_HOST
const mailPort = Number(process.env.MAIL_PORT || 465)
const isSecure = process.env.MAIL_ENCRYPTION === 'ssl' || mailPort === 465

const s3Bucket = process.env.S3_BUCKET
const s3Endpoint = process.env.S3_ENDPOINT
const s3Region = process.env.S3_REGION || 'us-east-1'
const s3AccessKey = process.env.S3_ACCESS_KEY
const s3SecretKey = process.env.S3_SECRET_KEY
const isS3Configured = Boolean(s3Bucket && s3AccessKey && s3SecretKey)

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
  graphQL: {
    disable: true,
  },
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
    tasks: [logAuditTask, generateRecurringTasksJob, sendNotificationEmailTask],
    autoRun: [
      {
        queue: 'audit-logs',
        // Run every minute
        cron: '* * * * *',
      },
      {
        queue: 'notification-emails',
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
  plugins: [
    s3Storage({
      enabled: isS3Configured,
      collections: {
        media: true,
      },
      bucket: s3Bucket || '',
      config: {
        credentials: {
          accessKeyId: s3AccessKey || '',
          secretAccessKey: s3SecretKey || '',
        },
        region: s3Region,
        ...(s3Endpoint
          ? {
              endpoint: s3Endpoint,
              forcePathStyle: true,
            }
          : {}),
      },
    }),
  ],
})
