import path from 'path'
import sharp from 'sharp'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { sql } from 'drizzle-orm'
import { uniqueIndex } from 'drizzle-orm/pg-core'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { s3Storage } from '@payloadcms/storage-s3'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'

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
  Attendance,
  WorkSessions,
} from './collections'
import { defaultLexical } from './fields/defaultLexical'
import { AppAppearance } from './global/app-appearance'
import { generateRecurringTasksJob } from './jobs/generateRecurringTasksJob'
import { logAuditTask } from './jobs/logAuditTask'
import { sendNotificationEmailTask } from './jobs/sendNotificationEmailTask'
import { workTrackerEndpoints } from './endpoints/work-tracker'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const isProductionRuntime =
  process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build'

const payloadSecret = process.env.PAYLOAD_SECRET?.trim() || ''
const databaseUrl = process.env.DATABASE_URL?.trim() || ''

if (isProductionRuntime) {
  if (!payloadSecret || payloadSecret === 'YOUR_SECRET_HERE' || payloadSecret.length < 16) {
    throw new Error(
      'PAYLOAD_SECRET must be configured with a strong secret (at least 16 characters) in production.',
    )
  }
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be configured in production.')
  }
}

function resolveAllowedOrigins(rawSiteUrl?: string): string[] {
  const origins = new Set<string>()
  const trimmed = rawSiteUrl?.trim()

  if (trimmed) {
    try {
      const parsed = new URL(trimmed)
      origins.add(parsed.origin)

      // Allow both localhost and 127.0.0.1 when configured for loopback
      if (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost') {
        const portSuffix = parsed.port ? `:${parsed.port}` : ''
        origins.add(`${parsed.protocol}//localhost${portSuffix}`)
        origins.add(`${parsed.protocol}//127.0.0.1${portSuffix}`)
      }
    } catch {
      // Ignore invalid SITE_URL
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000')
    origins.add('http://127.0.0.1:3000')
  }

  return Array.from(origins)
}

const allowedOrigins = resolveAllowedOrigins(process.env.SITE_URL)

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
  ...(allowedOrigins.length > 0 ? { cors: allowedOrigins } : {}),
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
    meta: {
      titleSuffix: '- Zoro Flow',
      description:
        'Zoro Flow — Internal company management platform for projects, tasks, teams, and operations.',
      defaultOGImageType: 'off',
      icons: [
        {
          rel: 'icon',
          type: 'image/png',
          url: '/assets/images/zoro.png',
        },
        {
          rel: 'apple-touch-icon',
          type: 'image/png',
          url: '/assets/images/zoro.png',
        },
      ],
      openGraph: {
        siteName: 'Zoro Flow',
        description:
          'Zoro Flow — Internal company management platform for projects, tasks, teams, and operations.',
        images: [
          {
            url: '/assets/images/zoro.png',
            width: 274,
            height: 269,
            alt: 'Zoro Flow',
          },
        ],
      },
    },
    components: {
      actions: ['@/collections/notifications/components/NotificationBell#NotificationBell'],
      afterLogin: ['@/components/auth/GoogleLoginSection#GoogleLoginSection'],
      beforeDashboard: ['@/components/dashboard/DashboardSummary#DashboardSummary', '@/components/dashboard/WorkTracker#WorkTracker'],
      beforeNavLinks: ['@/components/branding/SidebarBrand#SidebarBrand'],
      graphics: {
        Icon: '@/components/branding/BrandIcon#BrandIcon',
        Logo: '@/components/branding/BrandLogo#BrandLogo',
      },
      providers: ['@/global/app-appearance/components/AppAppearanceProvider#AppAppearanceProvider'],
    },
  },
  i18n: {
    translations: {
      en: {
        general: {
          payloadSettings: 'Zoro Flow Settings',
        },
      },
    },
  },
  globals: [AppAppearance],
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
    Attendance,
    WorkSessions
  ],
  editor: defaultLexical,
  graphQL: {
    disable: true,
  },
  email: mailHost
    ? nodemailerAdapter({
        defaultFromAddress: process.env.MAIL_FROM_ADDRESS || 'noreply@example.com',
        defaultFromName: process.env.MAIL_FROM_NAME || 'Zoro Flow',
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
  secret: payloadSecret,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    push: process.env.NODE_ENV !== 'production',
    migrationDir: path.resolve(dirname, 'migrations'),
    pool: {
      connectionString: databaseUrl,
    },
    afterSchemaInit: [
      ({ schema, extendTable }) => {
        const workSessionsTable = schema.tables.work_sessions
        if (workSessionsTable) {
          extendTable({
            table: workSessionsTable,
            extraConfig: (cols) => ({
              work_sessions_one_active_per_employee_idx: uniqueIndex(
                'work_sessions_one_active_per_employee_idx',
              )
                .on(cols.employee)
                .where(sql`${cols.status} = 'active'`),
            }),
          })
        }
        return schema
      },
    ],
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

  endpoints: [
    ...workTrackerEndpoints
  ]
})
