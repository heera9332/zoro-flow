import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Roles } from './collections/Roles'
import { Permissions } from './collections/Permissions'
import { RolePermissions } from './collections/RolePermissions'
import { Teams } from './collections/Teams'
import { AuditLogs } from './collections/AuditLogs'
import { Projects } from './collections/Projects'
import { Tasks } from './collections/Tasks'
import { Comments } from './collections/Comments'
import { Categories } from './collections/Categories'
import { Tags } from './collections/Tags'
import { Notifications } from './collections/Notifications'
import { NotificationTemplateCategories } from './collections/NotificationTemplateCategories'
import { NotificationTemplates } from './collections/NotificationTemplates'
import { defaultLexical } from './fields/defaultLexical'
import { logAuditTask } from './jobs/logAuditTask'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const mailHost = process.env.MAIL_HOST
const mailPort = Number(process.env.MAIL_PORT || 465)
const isSecure = process.env.MAIL_ENCRYPTION === 'ssl' || mailPort === 465

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [
    Users,
    Roles,
    Permissions,
    RolePermissions,
    Teams,
    Projects,
    Tasks,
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
    tasks: [logAuditTask],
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
