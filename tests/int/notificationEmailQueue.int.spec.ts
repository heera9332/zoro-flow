import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/collections/users'
import { seedAll } from '@/seed/index'
import {
  NOTIFICATION_EMAIL_QUEUE,
  createNotification,
  processNotificationEmailJobs,
} from '@/services/notificationService'

let payload: Payload

describe('Notification Email Delivery via Payload Job Queue', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let pmUser: any
  let devUser: any
  let salesUser: any
  let sampleProjectId: number | string

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)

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

    // Reset preferences and clear any pre-existing queued email jobs from seeding
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'users',
      id: salesUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
    await payload.delete({
      collection: 'payload-jobs',
      where: {
        queue: { equals: NOTIFICATION_EMAIL_QUEUE },
      },
      overrideAccess: true,
    })
  })

  afterAll(async () => {
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'users',
      id: salesUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
    await payload.delete({
      collection: 'payload-jobs',
      where: {
        queue: { equals: NOTIFICATION_EMAIL_QUEUE },
      },
      overrideAccess: true,
    })
  })

  it('queues an email job in payload-jobs and sends email when processed', async () => {
    const uniqueTitle = `Queue Email Task ${Date.now()}`
    const slug = `queue-email-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: uniqueTitle,
        slug,
        assignee: devUser.id,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'high',
        project: sampleProjectId as number,
      },
      user: pmUser,
      overrideAccess: false,
    })

    const queuedJobs = await payload.find({
      collection: 'payload-jobs',
      where: {
        and: [
          { taskSlug: { equals: 'sendNotificationEmail' } },
          { queue: { equals: NOTIFICATION_EMAIL_QUEUE } },
          { completedAt: { exists: false } },
        ],
      },
      overrideAccess: true,
    })

    const matchingJob = queuedJobs.docs.find(
      (job: any) =>
        String(job.input?.recipientId) === String(devUser.id) &&
        String(job.input?.title || '').includes(uniqueTitle) &&
        String(job.input?.link || '').includes(`/tasks/${task.id}`)
    )

    expect(matchingJob).toBeDefined()

    const originalEmail = payload.email
    const sendEmailSpy = vi.spyOn(payload, 'sendEmail').mockResolvedValue({} as never)
    if (!payload.email) {
      ;(payload as { email?: unknown }).email = { sendEmail: sendEmailSpy }
    }

    try {
      await processNotificationEmailJobs(payload)

      expect(sendEmailSpy).toHaveBeenCalled()
      const matchingCall = sendEmailSpy.mock.calls.find(
        ([arg]) =>
          arg.to === devUser.email && String(arg.subject || '').includes(uniqueTitle)
      )
      expect(matchingCall).toBeDefined()
      expect(matchingCall![0].html).toContain(uniqueTitle)
      expect(matchingCall![0].text).toContain(uniqueTitle)
    } finally {
      sendEmailSpy.mockRestore()
      ;(payload as { email?: unknown }).email = originalEmail
    }
  })

  it('does not queue email when user disabled email notifications, but queues when only inApp is disabled', async () => {
    // 1. Disable email, keep inApp enabled for devUser
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        notificationPreferences: {
          issuesAndTasks: {
            assignedToMe: { inApp: true, email: false },
          },
        },
      },
      overrideAccess: true,
    })

    const noEmailTitle = `No Email Notification ${Date.now()}`
    const notifId = await createNotification(payload, {
      recipientId: devUser.id,
      senderId: pmUser.id,
      type: 'task_assigned',
      title: noEmailTitle,
      message: 'Should only create in-app notification',
    })

    expect(notifId).not.toBeNull()

    const jobsAfterDisabledEmail = await payload.find({
      collection: 'payload-jobs',
      where: {
        and: [
          { taskSlug: { equals: 'sendNotificationEmail' } },
          { queue: { equals: NOTIFICATION_EMAIL_QUEUE } },
          { completedAt: { exists: false } },
        ],
      },
      overrideAccess: true,
    })
    expect(
      jobsAfterDisabledEmail.docs.some((j: any) => j.input?.title === noEmailTitle)
    ).toBe(false)

    // 2. Disable inApp, enable email for salesUser
    await payload.update({
      collection: 'users',
      id: salesUser.id,
      data: {
        notificationPreferences: {
          commentsAndMentions: {
            mentions: { inApp: false, email: true },
          },
        },
      },
      overrideAccess: true,
    })

    const emailOnlyTitle = `Email Only Notification ${Date.now()}`
    const emailOnlyId = await createNotification(payload, {
      recipientId: salesUser.id,
      senderId: pmUser.id,
      type: 'mention',
      title: emailOnlyTitle,
      message: 'Should queue email even when inApp is disabled',
      link: '/admin/collections/tasks/1',
    })

    expect(emailOnlyId).toBeNull()

    const jobsAfterEmailOnly = await payload.find({
      collection: 'payload-jobs',
      where: {
        and: [
          { taskSlug: { equals: 'sendNotificationEmail' } },
          { queue: { equals: NOTIFICATION_EMAIL_QUEUE } },
          { completedAt: { exists: false } },
        ],
      },
      overrideAccess: true,
    })
    expect(
      jobsAfterEmailOnly.docs.some(
        (j: any) =>
          j.input?.title === emailOnlyTitle &&
          String(j.input?.recipientId) === String(salesUser.id)
      )
    ).toBe(true)
  })

  it('skips sending email during job execution if user later disables email preference', async () => {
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

    const title = `Revoked Pref Email ${Date.now()}`
    await createNotification(payload, {
      recipientId: devUser.id,
      senderId: pmUser.id,
      type: 'task_assigned',
      title,
    })

    // User disables email before the job worker runs
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        notificationPreferences: {
          issuesAndTasks: {
            assignedToMe: { inApp: true, email: false },
          },
        },
      },
      overrideAccess: true,
    })

    const originalEmail = payload.email
    const sendEmailSpy = vi.spyOn(payload, 'sendEmail').mockResolvedValue({} as never)
    if (!payload.email) {
      ;(payload as { email?: unknown }).email = { sendEmail: sendEmailSpy }
    }

    try {
      await processNotificationEmailJobs(payload)

      const matchingCall = sendEmailSpy.mock.calls.find(
        ([arg]) => String(arg.subject || '') === title
      )
      expect(matchingCall).toBeUndefined()
    } finally {
      sendEmailSpy.mockRestore()
      ;(payload as { email?: unknown }).email = originalEmail
    }
  })
})
