import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'
import { seedNotificationTemplateCategories } from '@/seed/seedNotificationTemplateCategories'
import { seedNotificationTemplates } from '@/seed/seedNotificationTemplates'
import { renderNotificationTemplate } from '@/services/notificationService'

let payload: Payload

describe('Notification Template Categories & Notification Templates', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)

    adminUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      overrideAccess: true,
    })

    pmUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['pm@zoroflow.com'],
      overrideAccess: true,
    })

    devUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['dev@zoroflow.com'],
      overrideAccess: true,
    })
  })

  describe('Notification Template Categories', () => {
    it('seeds all default notification template categories idempotently', async () => {
      const categories = await payload.find({
        collection: 'notification-template-categories',
        overrideAccess: true,
        limit: 100,
      })

      // At least 13 categories (9 preference + 4 system)
      expect(categories.totalDocs).toBeGreaterThanOrEqual(13)

      // Re-running seeder should not duplicate categories
      const reseeded = await seedNotificationTemplateCategories(payload)
      expect(Object.keys(reseeded).length).toBeGreaterThanOrEqual(13)

      const categoriesAfter = await payload.find({
        collection: 'notification-template-categories',
        overrideAccess: true,
        limit: 100,
      })
      expect(categoriesAfter.totalDocs).toBe(categories.totalDocs)
    })

    it('allows category name to be renamed while key remains read-only', async () => {
      const issuesTasks = (
        await payload.find({
          collection: 'notification-template-categories',
          where: { key: { equals: 'issuesAndTasks' } },
          overrideAccess: true,
        })
      ).docs[0]

      expect(issuesTasks).toBeDefined()
      expect(issuesTasks.key).toBe('issuesAndTasks')

      // Admin renames the category display name
      const updated = await payload.update({
        collection: 'notification-template-categories',
        id: issuesTasks.id,
        data: {
          name: 'Tasks & Issue Tracking',
        },
        user: adminUser,
        overrideAccess: false,
      })
      expect(updated.name).toBe('Tasks & Issue Tracking')

      // Attempting to modify the read-only key via API is stripped/ignored
      const attemptApiUpdate = await payload.update({
        collection: 'notification-template-categories',
        id: issuesTasks.id,
        data: {
          key: 'modifiedKeyAttempt',
        },
        user: adminUser,
        overrideAccess: false,
      })
      expect(attemptApiUpdate.key).toBe('issuesAndTasks')

      // Attempting to modify key even with overrideAccess throws an error via beforeChange hook
      await expect(
        payload.update({
          collection: 'notification-template-categories',
          id: issuesTasks.id,
          data: {
            key: 'modifiedKeyAttempt',
          },
          overrideAccess: true,
        })
      ).rejects.toThrow(/read-only and cannot be modified/)
    })

    it('protects system categories from deletion and slug modification', async () => {
      const systemCat = (
        await payload.find({
          collection: 'notification-template-categories',
          where: { slug: { equals: 'account-security' } },
          overrideAccess: true,
        })
      ).docs[0]

      expect(systemCat).toBeDefined()
      expect(systemCat.isSystem).toBe(true)

      // Deleting system category must be rejected
      await expect(
        payload.delete({
          collection: 'notification-template-categories',
          id: systemCat.id,
          user: adminUser,
          overrideAccess: false,
        })
      ).rejects.toThrow(/System notification template categories cannot be deleted/)

      // Modifying system category slug must be rejected
      await expect(
        payload.update({
          collection: 'notification-template-categories',
          id: systemCat.id,
          data: {
            slug: 'tampered-slug',
          },
          user: adminUser,
          overrideAccess: false,
        })
      ).rejects.toThrow(/System notification template category slugs cannot be modified/)
    })
  })

  describe('Notification Templates with Placeholders', () => {
    it('seeds respective notification templates for each category with placeholders', async () => {
      const templates = await payload.find({
        collection: 'notification-templates',
        overrideAccess: true,
        limit: 100,
      })

      expect(templates.totalDocs).toBeGreaterThanOrEqual(15)

      // Verify specific templates and their placeholders
      const taskAssigned = templates.docs.find((t) => t.key === 'task_assigned')
      expect(taskAssigned).toBeDefined()
      expect(taskAssigned?.subject).toContain('{{taskTitle}}')
      expect(taskAssigned?.inAppMessage).toContain('{{actorName}}')
      expect(taskAssigned?.inAppMessage).toContain('{{taskTitle}}')
      expect(taskAssigned?.inAppMessage).toContain('{{priority}}')
      expect(taskAssigned?.emailBody).toContain('{{recipientName}}')
      expect(taskAssigned?.emailBody).toContain('{{link}}')

      const varNames = taskAssigned?.variables?.map((v) => v.name)
      expect(varNames).toContain('recipientName')
      expect(varNames).toContain('actorName')
      expect(varNames).toContain('taskTitle')
      expect(varNames).toContain('projectName')

      // Verify system template (e.g. login_alerts)
      const loginAlert = templates.docs.find((t) => t.key === 'login_alerts')
      expect(loginAlert).toBeDefined()
      expect(loginAlert?.type).toBe('system')
      expect(loginAlert?.subject).toContain('{{device}}')
      expect(loginAlert?.inAppMessage).toContain('{{ipAddress}}')
      expect(loginAlert?.emailBody).toContain('{{securityUrl}}')
    })

    it('verifies all auth-related notification templates are seeded with hardcoded placeholders', async () => {
      const authTemplates = await payload.find({
        collection: 'notification-templates',
        where: {
          key: {
            in: [
              'auth_welcome',
              'auth_password_reset',
              'auth_verify_email',
              'auth_mfa_code',
              'auth_account_locked',
            ],
          },
        },
        overrideAccess: true,
      })

      expect(authTemplates.totalDocs).toBe(5)

      // 1. Password Reset template
      const pwReset = authTemplates.docs.find((t) => t.key === 'auth_password_reset')
      expect(pwReset).toBeDefined()
      expect(pwReset?.subject).toContain('ZoroFlow')
      expect(pwReset?.emailBody).toContain('{{resetUrl}}')
      expect(pwReset?.emailBody).toContain('{{expiresIn}}')
      expect(pwReset?.emailBody).toContain('{{ipAddress}}')
      expect(pwReset?.availablePlaceholders).toContain('{{resetUrl}}')
      expect(pwReset?.availablePlaceholders).toContain('{{recipientName}}')

      // 2. Welcome template
      const welcome = authTemplates.docs.find((t) => t.key === 'auth_welcome')
      expect(welcome).toBeDefined()
      expect(welcome?.emailBody).toContain('{{temporaryPassword}}')
      expect(welcome?.emailBody).toContain('{{loginUrl}}')

      // 3. Email verification template
      const verifyEmail = authTemplates.docs.find((t) => t.key === 'auth_verify_email')
      expect(verifyEmail).toBeDefined()
      expect(verifyEmail?.emailBody).toContain('{{verifyUrl}}')

      // 4. MFA Code template
      const mfa = authTemplates.docs.find((t) => t.key === 'auth_mfa_code')
      expect(mfa).toBeDefined()
      expect(mfa?.emailBody).toContain('{{otpCode}}')

      // 5. Account Locked template
      const locked = authTemplates.docs.find((t) => t.key === 'auth_account_locked')
      expect(locked).toBeDefined()
      expect(locked?.emailBody).toContain('{{failedAttempts}}')
      expect(locked?.emailBody).toContain('{{unlockUrl}}')
    })

    it('hardens placeholders: rejects template text containing invalid or unapproved placeholders', async () => {
      const pwReset = (
        await payload.find({
          collection: 'notification-templates',
          where: { key: { equals: 'auth_password_reset' } },
          overrideAccess: true,
        })
      ).docs[0]

      expect(pwReset).toBeDefined()

      // Attempting to save a template with an unauthorized or misspelled placeholder tag
      await expect(
        payload.update({
          collection: 'notification-templates',
          id: pwReset.id,
          data: {
            emailBody: 'Click here: {{invalidPlaceholder}} to reset your password.',
          },
          user: adminUser,
          overrideAccess: false,
        })
      ).rejects.toThrow(/Invalid placeholder "{{invalidPlaceholder}}"/)
    })

    it('displays hardcoded placeholders in availablePlaceholders while editing', async () => {
      const taskAssigned = (
        await payload.find({
          collection: 'notification-templates',
          where: { key: { equals: 'task_assigned' } },
          overrideAccess: true,
        })
      ).docs[0]

      expect(taskAssigned).toBeDefined()
      expect(taskAssigned.availablePlaceholders).toBeDefined()
      expect(taskAssigned.availablePlaceholders).toContain('{{taskTitle}}')
      expect(taskAssigned.availablePlaceholders).toContain('{{actorName}}')
      expect(taskAssigned.availablePlaceholders).toContain('{{recipientName}}')
      expect(taskAssigned.availablePlaceholders).toContain('{{priority}}')
    })

    it('allows template name and body to be updated while key remains read-only', async () => {
      const taskAssigned = (
        await payload.find({
          collection: 'notification-templates',
          where: { key: { equals: 'task_assigned' } },
          overrideAccess: true,
        })
      ).docs[0]

      expect(taskAssigned).toBeDefined()

      // Admin renames the template display name and customizes the template
      const updated = await payload.update({
        collection: 'notification-templates',
        id: taskAssigned.id,
        data: {
          name: 'Task Assigned Notification (Custom)',
          subject: '[Action Required] New Task: {{taskTitle}}',
        },
        user: adminUser,
        overrideAccess: false,
      })
      expect(updated.name).toBe('Task Assigned Notification (Custom)')
      expect(updated.subject).toBe('[Action Required] New Task: {{taskTitle}}')

      // Attempting to modify read-only template key via API is stripped/ignored
      const attemptApiUpdate = await payload.update({
        collection: 'notification-templates',
        id: taskAssigned.id,
        data: {
          key: 'new_task_assigned_key',
        },
        user: adminUser,
        overrideAccess: false,
      })
      expect(attemptApiUpdate.key).toBe('task_assigned')

      // Attempting to modify template key with overrideAccess throws an error via beforeChange hook
      await expect(
        payload.update({
          collection: 'notification-templates',
          id: taskAssigned.id,
          data: {
            key: 'new_task_assigned_key',
          },
          overrideAccess: true,
        })
      ).rejects.toThrow(/read-only and cannot be modified/)
    })

    it('protects system notification templates from deletion', async () => {
      const mentionTemplate = (
        await payload.find({
          collection: 'notification-templates',
          where: { key: { equals: 'mention' } },
          overrideAccess: true,
        })
      ).docs[0]

      expect(mentionTemplate).toBeDefined()
      expect(mentionTemplate.isSystem).toBe(true)

      await expect(
        payload.delete({
          collection: 'notification-templates',
          id: mentionTemplate.id,
          user: adminUser,
          overrideAccess: false,
        })
      ).rejects.toThrow(/System notification templates cannot be deleted/)
    })

    it('correctly interpolates template placeholders via renderNotificationTemplate', () => {
      const template =
        'Hello {{recipientName}}, you have been assigned to "{{taskTitle}}" by {{actorName}} in project {{projectName}} (Priority: {{priority}}). View: {{link}}'

      const rendered = renderNotificationTemplate(template, {
        recipientName: 'Alex',
        taskTitle: 'Implement RBAC',
        actorName: 'Sarah',
        projectName: 'ZoroFlow',
        priority: 'Urgent',
        link: '/tasks/101',
      })

      expect(rendered).toBe(
        'Hello Alex, you have been assigned to "Implement RBAC" by Sarah in project ZoroFlow (Priority: Urgent). View: /tasks/101'
      )

      // Test with missing/undefined variables
      const partial = renderNotificationTemplate('Task: {{taskTitle}}, Due: {{dueDate}}', {
        taskTitle: 'Audit Logs',
      })
      expect(partial).toBe('Task: Audit Logs, Due: ')
    })

    it('enforces RBAC: settings.view roles can read templates, developer and unauthenticated users cannot', async () => {
      // Admin user (with settings.view) can read templates and categories
      const adminTemplates = await payload.find({
        collection: 'notification-templates',
        user: adminUser,
        overrideAccess: false,
        limit: 5,
      })
      expect(adminTemplates.docs.length).toBeGreaterThan(0)

      const adminCategories = await payload.find({
        collection: 'notification-template-categories',
        user: adminUser,
        overrideAccess: false,
        limit: 5,
      })
      expect(adminCategories.docs.length).toBeGreaterThan(0)

      // Dev user (without settings.view) is denied reading templates and categories
      await expect(
        payload.find({
          collection: 'notification-templates',
          user: devUser,
          overrideAccess: false,
          limit: 5,
        })
      ).rejects.toThrow(/Forbidden|not allowed/)

      await expect(
        payload.find({
          collection: 'notification-template-categories',
          user: devUser,
          overrideAccess: false,
          limit: 5,
        })
      ).rejects.toThrow(/Forbidden|not allowed/)

      // Unauthenticated read rejected
      await expect(
        payload.find({
          collection: 'notification-templates',
          overrideAccess: false,
          limit: 5,
        })
      ).rejects.toThrow(/Forbidden|not allowed/)

      // Regular user cannot create templates
      const firstCat = (
        await payload.find({
          collection: 'notification-template-categories',
          limit: 1,
          overrideAccess: true,
        })
      ).docs[0]

      await expect(
        payload.create({
          collection: 'notification-templates',
          data: {
            name: 'Unauthorized Template',
            slug: 'unauthorized-template',
            key: 'unauthorized_template',
            category: firstCat.id,
            type: 'preference',
            subject: 'Test {{var}}',
            status: 'active',
          },
          user: devUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()
    })

    it('verifies seeded notifications have category and template relationships populated', async () => {
      const seededNotifId = seededData.notifications['dev-task-assigned']
      expect(seededNotifId).toBeDefined()

      const notif = await payload.findByID({
        collection: 'notifications',
        id: seededNotifId,
        depth: 1,
        overrideAccess: true,
      })

      expect(notif.category).toBeDefined()
      const category = notif.category as any
      expect(category.slug).toBe('issues-tasks')
      expect(category.key).toBe('issuesAndTasks')

      expect(notif.template).toBeDefined()
      const template = notif.template as any
      expect(template.key).toBe('task_assigned')
      expect(template.subject).toContain('{{taskTitle}}')
    })
  })
})
