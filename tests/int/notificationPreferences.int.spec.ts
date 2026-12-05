import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, afterAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'
import { Users, DEFAULT_NOTIFICATION_PREFERENCES } from '@/collections/users'
import { createLexicalContent, createLexicalWithMention } from '@/fields/defaultLexical'
import { isNotificationEnabled, isPreferenceEnabled, UserNotificationPreferences } from '@/services/notificationService'

let payload: Payload

describe('Categorized Notification Preferences & Event Filtering', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any
  let salesUser: any
  let sampleProjectId: number | string

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)

    adminUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      depth: 0,
      overrideAccess: true,
    })

    pmUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['pm@zoroflow.com'],
      depth: 0,
      overrideAccess: true,
    })

    devUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['dev@zoroflow.com'],
      depth: 0,
      overrideAccess: true,
    })

    salesUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['sales@zoroflow.com'],
      depth: 0,
      overrideAccess: true,
    })

    sampleProjectId = seededData.projects['zoroflow-core']

    // Reset clean preferences for test users
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'users',
      id: pmUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'users',
      id: salesUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })

    // Clean up any tasks from previous runs
    await payload.delete({
      collection: 'tasks',
      where: {
        slug: {
          contains: 'pref-',
        },
      },
      overrideAccess: true,
    })
  })

  afterAll(async () => {
    // Clean up tasks created during preference tests
    try {
      await payload.delete({
        collection: 'tasks',
        where: {
          slug: {
            contains: 'pref-',
          },
        },
        overrideAccess: true,
      })
    } catch {}

    if (devUser?.id) {
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
        overrideAccess: true,
      })
    }
    if (pmUser?.id) {
      await payload.update({
        collection: 'users',
        id: pmUser.id,
        data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
        overrideAccess: true,
      })
    }
    if (salesUser?.id) {
      await payload.update({
        collection: 'users',
        id: salesUser.id,
        data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
        overrideAccess: true,
      })
    }
  })

  describe('Categorized Notification Preferences Endpoints & Storage', () => {
    const endpoints = Array.isArray(Users.endpoints) ? Users.endpoints : []
    const getPreferencesEndpoint = endpoints.find(
      (e: any) => e.path === '/notification-preferences' && e.method?.toLowerCase() === 'get'
    )
    const patchPreferencesEndpoint = endpoints.find(
      (e: any) => e.path === '/notification-preferences' && e.method?.toLowerCase() === 'patch'
    )

    it('rejects unauthenticated requests with 401', async () => {
      expect(getPreferencesEndpoint).toBeDefined()
      expect(patchPreferencesEndpoint).toBeDefined()

      const unauthReq: any = { payload, user: null }
      const getRes = await getPreferencesEndpoint!.handler(unauthReq)
      expect(getRes.status).toBe(401)

      const patchRes = await patchPreferencesEndpoint!.handler(unauthReq)
      expect(patchRes.status).toBe(401)
    })

    it('returns default notification preferences containing all 12 categories', async () => {
      const authReq: any = { payload, user: devUser }
      const res = await getPreferencesEndpoint!.handler(authReq)
      expect(res.status).toBe(200)

      const data = await res.json()
      const prefs = data.preferences
      expect(prefs).toBeDefined()

      // 1. Account & Security
      expect(prefs.accountAndSecurity.loginAlerts).toEqual({ inApp: true, email: true })
      expect(prefs.accountAndSecurity.passwordChanges).toEqual({ inApp: true, email: true })
      expect(prefs.accountAndSecurity.securityChanges).toEqual({ inApp: true, email: true })
      expect(prefs.accountAndSecurity.suspiciousActivity).toEqual({ inApp: true, email: true })

      // 2. Projects
      expect(prefs.projects.projectInvitations).toEqual({ inApp: true, email: true })
      expect(prefs.projects.membershipChanges).toEqual({ inApp: true, email: true })
      expect(prefs.projects.projectUpdates).toEqual({ inApp: true, email: true })

      // 3. Issues / Tasks
      expect(prefs.issuesAndTasks.assignedToMe).toEqual({ inApp: true, email: true })
      expect(prefs.issuesAndTasks.mentionedMe).toEqual({ inApp: true, email: true })
      expect(prefs.issuesAndTasks.commented).toEqual({ inApp: true, email: true })
      expect(prefs.issuesAndTasks.statusChanged).toEqual({ inApp: true, email: true })
      expect(prefs.issuesAndTasks.priorityChanged).toEqual({ inApp: true, email: true })

      // 4. Comments & Mentions
      expect(prefs.commentsAndMentions.mentions).toEqual({ inApp: true, email: true })
      expect(prefs.commentsAndMentions.replies).toEqual({ inApp: true, email: true })
      expect(prefs.commentsAndMentions.commentsOnMyIssues).toEqual({ inApp: true, email: true })

      // 5. Assignments
      expect(prefs.assignments.assigned).toEqual({ inApp: true, email: true })
      expect(prefs.assignments.unassigned).toEqual({ inApp: true, email: true })
      expect(prefs.assignments.reassigned).toEqual({ inApp: true, email: true })

      // 6. Activity & Updates
      expect(prefs.activityAndUpdates.followingChanges).toEqual({ inApp: true, email: true })

      // 7. Approvals
      expect(prefs.approvals.approvalRequests).toEqual({ inApp: true, email: true })
      expect(prefs.approvals.approvalDecisions).toEqual({ inApp: true, email: true })

      // 8. Deadlines & Reminders
      expect(prefs.deadlinesAndReminders.dueDates).toEqual({ inApp: true, email: true })
      expect(prefs.deadlinesAndReminders.overdueItems).toEqual({ inApp: true, email: true })
      expect(prefs.deadlinesAndReminders.upcomingDeadlines).toEqual({ inApp: true, email: true })

      // 9. Billing & Payments
      expect(prefs.billingAndPayments.paymentSuccessFailure).toEqual({ inApp: true, email: true })
      expect(prefs.billingAndPayments.invoiceGenerated).toEqual({ inApp: true, email: true })
      expect(prefs.billingAndPayments.subscriptionChanges).toEqual({ inApp: true, email: true })

      // 10. System & Infrastructure
      expect(prefs.systemAndInfrastructure.serviceIncidents).toEqual({ inApp: true, email: true })
      expect(prefs.systemAndInfrastructure.deployments).toEqual({ inApp: true, email: true })
      expect(prefs.systemAndInfrastructure.systemAlerts).toEqual({ inApp: true, email: true })
      expect(prefs.systemAndInfrastructure.maintenance).toEqual({ inApp: true, email: true })

      // 11. Product Updates
      expect(prefs.productUpdates.newFeatures).toEqual({ inApp: true, email: true })
      expect(prefs.productUpdates.productAnnouncements).toEqual({ inApp: true, email: true })
      expect(prefs.productUpdates.releaseUpdates).toEqual({ inApp: true, email: true })

      // 12. Marketing
      expect(prefs.marketing.promotions).toEqual({ inApp: true, email: true })
      expect(prefs.marketing.newsletters).toEqual({ inApp: true, email: true })
      expect(prefs.marketing.productOffers).toEqual({ inApp: true, email: true })
    })

    it('updates and persists preferences via PATCH /notification-preferences', async () => {
      const updatePayload = {
        issuesAndTasks: {
          assignedToMe: { inApp: false, email: false },
        },
        commentsAndMentions: {
          mentions: { inApp: false },
        },
        marketing: {
          promotions: { email: false },
          newsletters: { email: false },
        },
      }

      const patchReq: any = {
        payload,
        user: devUser,
        json: async () => updatePayload,
      }

      const res = await patchPreferencesEndpoint!.handler(patchReq)
      expect(res.status).toBe(200)

      const result = await res.json()
      expect(result.success).toBe(true)
      expect(result.preferences.issuesAndTasks.assignedToMe.inApp).toBe(false)
      expect(result.preferences.issuesAndTasks.assignedToMe.email).toBe(false)
      expect(result.preferences.commentsAndMentions.mentions.inApp).toBe(false)
      expect(result.preferences.marketing.promotions.email).toBe(false)

      // Other unmodified categories should remain intact
      expect(result.preferences.accountAndSecurity.loginAlerts.inApp).toBe(true)
      expect(result.preferences.projects.projectInvitations.email).toBe(true)

      // Verify fetched directly from DB
      const freshUser = await payload.findByID({
        collection: 'users',
        id: devUser.id,
        depth: 0,
        overrideAccess: true,
      })
      const freshPrefs = freshUser.notificationPreferences as UserNotificationPreferences
      expect(freshPrefs?.issuesAndTasks?.assignedToMe?.inApp).toBe(false)
      expect(freshPrefs?.commentsAndMentions?.mentions?.inApp).toBe(false)
      expect(freshPrefs?.marketing?.promotions?.email).toBe(false)
    })

    it('allows a user to update their preferences via standard collection update', async () => {
      const updated = await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            issuesAndTasks: {
              statusChanged: { inApp: false, email: true },
            },
            systemAndInfrastructure: {
              maintenance: { inApp: true, email: false },
            },
          },
        },
        user: devUser,
        overrideAccess: false,
      })

      const updatedPrefs = updated.notificationPreferences as UserNotificationPreferences
      expect(updatedPrefs?.issuesAndTasks?.statusChanged?.inApp).toBe(false)
      expect(updatedPrefs?.systemAndInfrastructure?.maintenance?.email).toBe(false)
    })

    it('prevents a non-admin user from updating another user’s notification preferences', async () => {
      await expect(
        payload.update({
          collection: 'users',
          id: pmUser.id,
          data: {
            notificationPreferences: {
              issuesAndTasks: {
                assignedToMe: { inApp: false },
              },
            },
          },
          user: devUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()
    })
  })

  describe('Event-Based Notification Filtering for Categories', () => {
    it('suppresses in-app notification when issuesAndTasks.assignedToMe.inApp is false', async () => {
      // 1. Disable assignedToMe for Dev
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            issuesAndTasks: {
              assignedToMe: { inApp: false, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      const initialCount = await payload.count({
        collection: 'notifications',
        where: { recipient: { equals: devUser.id } },
        overrideAccess: true,
      })

      // 2. PM assigns task to Dev
      const slug1 = `pref-task-suppressed-${Date.now()}`
      await payload.create({
        collection: 'tasks',
        data: {
          title: 'Suppressed Task Assignment',
          slug: slug1,
          assignee: devUser.id,
          status: seededData.taskStatuses['todo'] as number,
          priority: 'medium',
          project: sampleProjectId as number,
        },
        user: pmUser,
        overrideAccess: false,
      })

      const countAfterDisabled = await payload.count({
        collection: 'notifications',
        where: { recipient: { equals: devUser.id } },
        overrideAccess: true,
      })
      expect(countAfterDisabled.totalDocs).toBe(initialCount.totalDocs)

      // 3. Re-enable assignedToMe for Dev
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            issuesAndTasks: {
              assignedToMe: { inApp: true, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      // 4. PM assigns another task to Dev
      const slug2 = `pref-task-delivered-${Date.now()}`
      const task2 = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Delivered Task Assignment',
          slug: slug2,
          assignee: devUser.id,
          status: seededData.taskStatuses['todo'] as number,
          priority: 'high',
          project: sampleProjectId as number,
        },
        user: pmUser,
        overrideAccess: false,
      })

      const devNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { task: { equals: task2.id } },
            { type: { equals: 'task_assigned' } },
          ],
        },
        overrideAccess: true,
      })
      expect(devNotifs.totalDocs).toBe(1)
      expect(devNotifs.docs[0].title).toContain('Delivered Task Assignment')
    })

    it('suppresses mention notifications when commentsAndMentions.mentions.inApp is false', async () => {
      // 1. Disable mentions for Dev
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            commentsAndMentions: {
              mentions: { inApp: false, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      // 2. PM creates a comment mentioning Dev
      const comment1 = await payload.create({
        collection: 'comments',
        data: {
          content: createLexicalWithMention('Checking categorized mention ', devUser.id, 'dev', '!'),
          project: sampleProjectId as number,
          author: pmUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      const suppressedNotif = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { comment: { equals: comment1.id } },
            { type: { equals: 'mention' } },
          ],
        },
        overrideAccess: true,
      })
      expect(suppressedNotif.totalDocs).toBe(0)

      // 3. Re-enable mentions for Dev
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            commentsAndMentions: {
              mentions: { inApp: true, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      // 4. PM creates another comment mentioning Dev
      const comment2 = await payload.create({
        collection: 'comments',
        data: {
          content: createLexicalWithMention('Re-enabled categorized mention ', devUser.id, 'dev', '!'),
          project: sampleProjectId as number,
          author: pmUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      const deliveredNotif = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { comment: { equals: comment2.id } },
            { type: { equals: 'mention' } },
          ],
        },
        overrideAccess: true,
      })
      expect(deliveredNotif.totalDocs).toBe(1)
    })

    it('suppresses status changed notification when issuesAndTasks.statusChanged.inApp is false', async () => {
      // 1. PM disables statusChanged notifications
      await payload.update({
        collection: 'users',
        id: pmUser.id,
        data: {
          notificationPreferences: {
            issuesAndTasks: {
              statusChanged: { inApp: false, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      // 2. PM creates a task assigned to Dev
      const slug1 = `pref-status-disabled-${Date.now()}`
      const task1 = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Status Change Test (Disabled)',
          slug: slug1,
          status: seededData.taskStatuses['in-progress'] as number,
          priority: 'low',
          project: sampleProjectId as number,
          assignee: devUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      // 3. Dev completes the task
      await payload.update({
        collection: 'tasks',
        id: task1.id,
        data: { status: seededData.taskStatuses['completed'] as number },
        user: devUser,
        overrideAccess: false,
      })

      // 4. Verify PM did NOT receive notification
      const pmSuppressedNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: pmUser.id } },
            { task: { equals: task1.id } },
            { type: { equals: 'task_completed' } },
          ],
        },
        overrideAccess: true,
      })
      expect(pmSuppressedNotifs.totalDocs).toBe(0)

      // 5. PM re-enables statusChanged
      await payload.update({
        collection: 'users',
        id: pmUser.id,
        data: {
          notificationPreferences: {
            issuesAndTasks: {
              statusChanged: { inApp: true, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      // 6. PM creates another task assigned to Dev and Dev completes it
      const slug2 = `pref-status-enabled-${Date.now()}`
      const task2 = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Status Change Test (Enabled)',
          slug: slug2,
          status: seededData.taskStatuses['in-progress'] as number,
          priority: 'low',
          project: sampleProjectId as number,
          assignee: devUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      await payload.update({
        collection: 'tasks',
        id: task2.id,
        data: { status: seededData.taskStatuses['completed'] as number },
        user: devUser,
        overrideAccess: false,
      })

      const pmDeliveredNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: pmUser.id } },
            { task: { equals: task2.id } },
            { type: { equals: 'task_completed' } },
          ],
        },
        overrideAccess: true,
      })
      expect(pmDeliveredNotifs.totalDocs).toBe(1)
    })

    it('suppresses comment reply notification when commentsAndMentions.replies.inApp is false', async () => {
      // 1. Dev disables replies
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            commentsAndMentions: {
              replies: { inApp: false, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      // 2. Dev writes parent comment
      const parentComment = await payload.create({
        collection: 'comments',
        data: {
          content: createLexicalContent('Categorized parent thread'),
          project: sampleProjectId as number,
          author: devUser.id,
        },
        user: devUser,
        overrideAccess: false,
      })

      // 3. PM replies
      const replyComment = await payload.create({
        collection: 'comments',
        data: {
          content: createLexicalContent('Reply to dev thread'),
          project: sampleProjectId as number,
          parentComment: parentComment.id,
          author: pmUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      // 4. Verify Dev receives no reply notification
      const devReplyNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { comment: { equals: replyComment.id } },
            { type: { equals: 'comment_reply' } },
          ],
        },
        overrideAccess: true,
      })
      expect(devReplyNotifs.totalDocs).toBe(0)
    })

    it('filters bulk notifications per recipient according to each user’s categorized preferences', async () => {
      // Dev has mentions: false, Sales has mentions: true
      await payload.update({
        collection: 'users',
        id: devUser.id,
        data: {
          notificationPreferences: {
            commentsAndMentions: {
              mentions: { inApp: false, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      await payload.update({
        collection: 'users',
        id: salesUser.id,
        data: {
          notificationPreferences: {
            commentsAndMentions: {
              mentions: { inApp: true, email: true },
            },
          },
        },
        overrideAccess: true,
      })

      const multiComment = await payload.create({
        collection: 'comments',
        data: {
          content: {
            root: {
              type: 'root',
              format: '' as const,
              indent: 0,
              version: 1,
              direction: 'ltr' as const,
              children: [
                {
                  type: 'paragraph',
                  format: '' as const,
                  indent: 0,
                  version: 1,
                  direction: 'ltr' as const,
                  children: [
                    { type: 'text', text: 'Hey ', version: 1 },
                    {
                      type: 'mention',
                      userId: devUser.id,
                      mentionName: 'dev',
                      text: '@dev',
                      version: 1,
                    },
                    { type: 'text', text: ' and ', version: 1 },
                    {
                      type: 'mention',
                      userId: salesUser.id,
                      mentionName: 'sales',
                      text: '@sales',
                      version: 1,
                    },
                  ],
                },
              ],
            },
          },
          project: sampleProjectId as number,
          author: pmUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      // Dev should NOT receive notification
      const devNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { comment: { equals: multiComment.id } },
          ],
        },
        overrideAccess: true,
      })
      expect(devNotifs.totalDocs).toBe(0)

      // Sales user SHOULD receive notification
      const salesNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: salesUser.id } },
            { comment: { equals: multiComment.id } },
          ],
        },
        overrideAccess: true,
      })
      expect(salesNotifs.totalDocs).toBe(1)
      expect(salesNotifs.docs[0].type).toBe('mention')
    })
  })

  describe('Categorized Preference Helpers', () => {
    it('isPreferenceEnabled and isNotificationEnabled check categorized preferences accurately', () => {
      const user = {
        notificationPreferences: {
          accountAndSecurity: {
            loginAlerts: { inApp: false, email: true },
          },
          billingAndPayments: {
            invoiceGenerated: { inApp: true, email: false },
          },
          issuesAndTasks: {
            assignedToMe: { inApp: false, email: true },
          },
        },
      }

      // Check specific preference helper
      expect(isPreferenceEnabled(user, 'accountAndSecurity', 'loginAlerts', 'inApp')).toBe(false)
      expect(isPreferenceEnabled(user, 'accountAndSecurity', 'loginAlerts', 'email')).toBe(true)
      expect(isPreferenceEnabled(user, 'billingAndPayments', 'invoiceGenerated', 'email')).toBe(false)
      expect(isPreferenceEnabled(user, 'billingAndPayments', 'invoiceGenerated', 'inApp')).toBe(true)

      // Check event-level mapping
      expect(isNotificationEnabled(user, 'task_assigned', 'inApp')).toBe(false)
      expect(isNotificationEnabled(user, 'task_assigned', 'email')).toBe(true)
      expect(isNotificationEnabled(user, 'system', 'inApp')).toBe(true) // defaults to true when unset
    })
  })
})
