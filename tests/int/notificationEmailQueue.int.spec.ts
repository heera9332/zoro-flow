import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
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

    // Reset preferences and clear any pre-existing queued email jobs from seeding
    await payload.update({
      collection: 'users',
      id: pmUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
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

  afterEach(async () => {
    await payload.update({
      collection: 'users',
      id: pmUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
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
      id: pmUser.id,
      data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
      overrideAccess: true,
    })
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

  it('sends emails for task assignment (assignee & reportedTo), status change, and completion', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const taskTitle = `Lifecycle Email Task ${suffix}`
    const createdTaskIds: Array<string | number> = []

    const originalEmail = payload.email
    const sendEmailSpy = vi.fn().mockResolvedValue({} as never)
    payload.email = {
      ...(originalEmail || {}),
      defaultFromAddress: 'noreply@zoroflow.test',
      defaultFromName: 'ZoroFlow',
      sendEmail: sendEmailSpy,
    } as any
    payload.sendEmail = sendEmailSpy

    try {
      // 1. Create unassigned task, then assign assignee (devUser) and reportedTo (salesUser) on update
      const unassignedTask = await payload.create({
        collection: 'tasks',
        data: {
          title: taskTitle,
          slug: `lifecycle-email-${suffix}`,
          status: seededData.taskStatuses['todo'] as number,
          priority: 'high',
          project: sampleProjectId as number,
        },
        user: pmUser,
        overrideAccess: false,
      })
      createdTaskIds.push(unassignedTask.id)

      await payload.update({
        collection: 'tasks',
        id: unassignedTask.id,
        data: {
          assignee: devUser.id,
          reportedTo: salesUser.id,
        },
        user: pmUser,
        overrideAccess: false,
      })

      await processNotificationEmailJobs(payload)

      const assignmentCalls = sendEmailSpy.mock.calls.filter(([arg]) =>
        String(arg.subject || '').includes(taskTitle)
      )
      expect(assignmentCalls.map(([arg]) => arg.to)).toEqual(
        expect.arrayContaining([devUser.email, salesUser.email])
      )
      expect(assignmentCalls.find(([arg]) => arg.to === pmUser.email)).toBeUndefined()

      // 2. Status change (todo -> in-progress) by adminUser notifies both assignee (devUser) and reportedTo (salesUser)
      sendEmailSpy.mockClear()
      await payload.update({
        collection: 'tasks',
        id: unassignedTask.id,
        data: {
          status: seededData.taskStatuses['in-progress'] as number,
        },
        user: adminUser,
        overrideAccess: false,
      })

      await processNotificationEmailJobs(payload)

      const statusCalls = sendEmailSpy.mock.calls.filter(([arg]) =>
        String(arg.subject || '').includes(`Task status changed: "${taskTitle}"`)
      )
      expect(statusCalls.map(([arg]) => arg.to).sort()).toEqual(
        [devUser.email, salesUser.email].sort()
      )
      expect(statusCalls[0][0].html).toContain('To Do')
      expect(statusCalls[0][0].html).toContain('In Progress')

      // 3. Status change when assignee === reportedTo sends only a single deduplicated email
      sendEmailSpy.mockClear()
      const sameUserTaskTitle = `Dedup Status Task ${suffix}`
      const sameUserTask = await payload.create({
        collection: 'tasks',
        data: {
          title: sameUserTaskTitle,
          slug: `dedup-status-${suffix}`,
          assignee: devUser.id,
          reportedTo: devUser.id,
          status: seededData.taskStatuses['todo'] as number,
          priority: 'medium',
          project: sampleProjectId as number,
        },
        user: pmUser,
        overrideAccess: false,
      })
      createdTaskIds.push(sameUserTask.id)

      await processNotificationEmailJobs(payload)
      const dedupAssignCalls = sendEmailSpy.mock.calls.filter(
        ([arg]) => arg.to === devUser.email && String(arg.subject || '').includes(sameUserTaskTitle)
      )
      expect(dedupAssignCalls).toHaveLength(1)

      sendEmailSpy.mockClear()
      await payload.update({
        collection: 'tasks',
        id: sameUserTask.id,
        data: {
          status: seededData.taskStatuses['review'] as number,
        },
        user: pmUser,
        overrideAccess: false,
      })

      await processNotificationEmailJobs(payload)
      const dedupStatusCalls = sendEmailSpy.mock.calls.filter(
        ([arg]) => arg.to === devUser.email && String(arg.subject || '').includes(sameUserTaskTitle)
      )
      expect(dedupStatusCalls).toHaveLength(1)

      // 4. Task completion by adminUser notifies createdBy (pmUser), reportedTo (salesUser), and assignee (devUser)
      sendEmailSpy.mockClear()
      await payload.update({
        collection: 'tasks',
        id: unassignedTask.id,
        data: {
          status: seededData.taskStatuses['completed'] as number,
        },
        user: adminUser,
        overrideAccess: false,
      })

      await processNotificationEmailJobs(payload)

      const completionCalls = sendEmailSpy.mock.calls.filter(([arg]) =>
        String(arg.subject || '').includes(`Task completed: "${taskTitle}"`)
      )
      expect(completionCalls.map(([arg]) => arg.to).sort()).toEqual(
        [devUser.email, pmUser.email, salesUser.email].sort()
      )
    } finally {
      payload.email = originalEmail
      payload.sendEmail = originalEmail?.sendEmail?.bind(originalEmail) as any
      if (createdTaskIds.length > 0) {
        await payload.delete({
          collection: 'notifications',
          where: { task: { in: createdTaskIds } },
          overrideAccess: true,
        })
        await payload.delete({
          collection: 'tasks',
          where: { id: { in: createdTaskIds } },
          overrideAccess: true,
        })
      }
    }
  })

  it('sends emails to owner and members on project status change and honors preferences', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const projectTitle = `Project Status Email ${suffix}`
    let projectId: string | number | null = null

    const originalEmail = payload.email
    const sendEmailSpy = vi.fn().mockResolvedValue({} as never)
    payload.email = {
      ...(originalEmail || {}),
      defaultFromAddress: 'noreply@zoroflow.test',
      defaultFromName: 'ZoroFlow',
      sendEmail: sendEmailSpy,
    } as any
    payload.sendEmail = sendEmailSpy

    try {
      const project = await payload.create({
        collection: 'projects',
        data: {
          title: projectTitle,
          slug: `project-status-email-${suffix}`,
          status: 'planning',
          priority: 'medium',
          owner: pmUser.id,
          members: [devUser.id, salesUser.id],
        },
        user: adminUser,
        overrideAccess: false,
      })
      projectId = project.id

      // Clear initial project_invitation emails
      await processNotificationEmailJobs(payload)
      sendEmailSpy.mockClear()

      // Disable projectUpdates email for salesUser to verify preference enforcement
      await payload.update({
        collection: 'users',
        id: salesUser.id,
        data: {
          notificationPreferences: {
            ...DEFAULT_NOTIFICATION_PREFERENCES,
            projects: {
              ...DEFAULT_NOTIFICATION_PREFERENCES.projects,
              projectUpdates: { inApp: true, email: false },
            },
          },
        },
        overrideAccess: true,
      })

      // Admin updates project status -> owner (pmUser) & member (devUser) receive email; salesUser does not
      await payload.update({
        collection: 'projects',
        id: project.id,
        data: {
          status: 'completed',
        },
        user: adminUser,
        overrideAccess: false,
      })

      await processNotificationEmailJobs(payload)

      const projectStatusCalls = sendEmailSpy.mock.calls.filter(([arg]) =>
        String(arg.subject || '').includes(projectTitle)
      )
      expect(projectStatusCalls.map(([arg]) => arg.to).sort()).toEqual(
        [devUser.email, pmUser.email].sort()
      )
      expect(projectStatusCalls[0][0].html).toContain('planning -&gt; completed')
      expect(projectStatusCalls[0][0].text).toContain('planning -> completed')
    } finally {
      payload.email = originalEmail
      payload.sendEmail = originalEmail?.sendEmail?.bind(originalEmail) as any
      await payload.update({
        collection: 'users',
        id: salesUser.id,
        data: { notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES },
        overrideAccess: true,
      })
      if (projectId !== null) {
        await payload.delete({
          collection: 'notifications',
          where: { project: { equals: projectId } },
          overrideAccess: true,
        })
        await payload.delete({
          collection: 'projects',
          id: projectId,
          overrideAccess: true,
        })
      }
    }
  })
})
