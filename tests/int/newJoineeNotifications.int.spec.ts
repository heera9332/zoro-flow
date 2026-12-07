// @vitest-environment node
import { getPayload, type Payload, type PayloadRequest } from 'payload'
import config from '@/payload.config'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/collections/users'
import { seedAll } from '@/seed/index'
import { acceptInvitation, createInvitation } from '@/services/invitationService'
import {
  NOTIFICATION_EMAIL_QUEUE,
  processNotificationEmailJobs,
} from '@/services/notificationService'

let payload: Payload

describe('New Joinee Notifications (In-App & Email)', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any
  let devRoleId: string | number

  const createdUserIds: Array<string | number> = []
  const createdInvitationIds: Array<string | number> = []

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)
    devRoleId = seededData.roles['developer']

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

    await payload.delete({
      collection: 'payload-jobs',
      where: {
        queue: { equals: NOTIFICATION_EMAIL_QUEUE },
      },
      overrideAccess: true,
    })
  })

  afterEach(async () => {
    vi.restoreAllMocks()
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
    await payload.delete({
      collection: 'payload-jobs',
      where: {
        queue: { equals: NOTIFICATION_EMAIL_QUEUE },
      },
      overrideAccess: true,
    })
  })

  afterAll(async () => {
    for (const id of createdUserIds) {
      try {
        await payload.delete({
          collection: 'notifications',
          where: {
            or: [{ recipient: { equals: id } }, { sender: { equals: id } }],
          },
          overrideAccess: true,
        })
      } catch {}
    }

    for (const id of createdInvitationIds) {
      try {
        await payload.delete({ collection: 'invitations', id, overrideAccess: true })
      } catch {}
    }

    for (const id of createdUserIds) {
      try {
        await payload.delete({ collection: 'users', id, overrideAccess: true })
      } catch {}
    }
  })

  it('sends in-app notifications and queues emails for existing active members on direct user creation', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

    // Create an inactive user first so we can verify inactive members do NOT receive notifications
    const inactiveUser = await payload.create({
      collection: 'users',
      data: {
        email: `inactive-member-${suffix}@zoroflow.test`,
        password: 'TestPassword123!',
        displayName: 'Inactive Member',
        roles: [devRoleId as any],
        status: 'inactive',
      },
      context: { skipNewJoineeNotifications: true },
      overrideAccess: true,
    })
    createdUserIds.push(inactiveUser.id)

    const sendEmailSpy = vi.fn().mockResolvedValue(undefined)
    const originalEmail = payload.email
    payload.email = {
      ...(originalEmail || {}),
      defaultFromAddress: 'noreply@zoroflow.test',
      defaultFromName: 'ZoroFlow',
      sendEmail: sendEmailSpy,
    } as any
    payload.sendEmail = sendEmailSpy

    try {
      const joineeEmail = `new-joinee-${suffix}@zoroflow.test`
      const joineeName = `Priya Nair ${suffix}`

      const newJoinee = await payload.create({
        collection: 'users',
        data: {
          email: joineeEmail,
          password: 'NewJoineePass123!',
          displayName: joineeName,
          roles: [devRoleId as any],
          status: 'active',
        },
        user: adminUser,
        overrideAccess: true,
      })
      createdUserIds.push(newJoinee.id)

      // Existing active members receive an in-app new_joinee notification
      const pmNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: pmUser.id } },
            { sender: { equals: newJoinee.id } },
            { type: { equals: 'new_joinee' } },
          ],
        },
        overrideAccess: true,
      })
      expect(pmNotifs.totalDocs).toBe(1)
      expect(pmNotifs.docs[0].title).toContain(joineeName)
      expect(pmNotifs.docs[0].message).toContain(joineeEmail)
      expect(pmNotifs.docs[0].link).toBe(`/admin/collections/users/${newJoinee.id}`)

      const devNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: devUser.id } },
            { sender: { equals: newJoinee.id } },
            { type: { equals: 'new_joinee' } },
          ],
        },
        overrideAccess: true,
      })
      expect(devNotifs.totalDocs).toBe(1)

      // New joinee must NOT be notified about themselves
      const selfNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: newJoinee.id } },
            { type: { equals: 'new_joinee' } },
          ],
        },
        overrideAccess: true,
      })
      expect(selfNotifs.totalDocs).toBe(0)

      // Inactive members must NOT receive in-app notifications
      const inactiveNotifs = await payload.find({
        collection: 'notifications',
        where: {
          and: [
            { recipient: { equals: inactiveUser.id } },
            { sender: { equals: newJoinee.id } },
            { type: { equals: 'new_joinee' } },
          ],
        },
        overrideAccess: true,
      })
      expect(inactiveNotifs.totalDocs).toBe(0)

      // Queued email jobs should exist for existing active members and NOT for self/inactive
      const queuedJobs = await payload.find({
        collection: 'payload-jobs',
        where: {
          queue: { equals: NOTIFICATION_EMAIL_QUEUE },
        },
        limit: 50,
        overrideAccess: true,
      })
      const joineeEmailJobs = queuedJobs.docs.filter(
        (j) => (j.input as { type?: string; title?: string } | undefined)?.type === 'new_joinee' &&
          (j.input as { title?: string } | undefined)?.title?.includes(joineeName),
      )

      const queuedRecipients = joineeEmailJobs.map(
        (j) => (j.input as { recipientId?: string })?.recipientId,
      )
      expect(queuedRecipients).toContain(String(pmUser.id))
      expect(queuedRecipients).toContain(String(devUser.id))
      expect(queuedRecipients).not.toContain(String(newJoinee.id))
      expect(queuedRecipients).not.toContain(String(inactiveUser.id))

      // Process email queue and verify actual email dispatch
      await processNotificationEmailJobs(payload)

      const sentRecipients = sendEmailSpy.mock.calls.map((c) => c[0]?.to)
      expect(sentRecipients).toContain(pmUser.email)
      expect(sentRecipients).toContain(devUser.email)
      expect(sentRecipients).not.toContain(joineeEmail)
      expect(sentRecipients).not.toContain(inactiveUser.email)

      const pmEmailCall = sendEmailSpy.mock.calls.find((c) => c[0]?.to === pmUser.email)?.[0]
      expect(pmEmailCall.subject).toContain(joineeName)
      expect(pmEmailCall.html).toContain('New Joinee')
      expect(pmEmailCall.html).toContain(joineeEmail)
      expect(pmEmailCall.text).toContain('New Joinee')
    } finally {
      payload.email = originalEmail
      payload.sendEmail = originalEmail?.sendEmail?.bind(originalEmail) as any
    }
  })

  it('sends new_joinee in-app and email notifications when a user accepts an invitation', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const inviteEmail = `invited-joinee-${suffix}@zoroflow.test`
    const inviteeName = `Karan Mehta ${suffix}`

    const req = {
      payload,
      user: adminUser,
      headers: new Headers({ host: '127.0.0.1:3000' }),
    } as unknown as PayloadRequest

    const { doc: invitation, inviteUrl } = await createInvitation({
      payload,
      req,
      input: {
        email: inviteEmail,
        roles: [devRoleId],
        teams: [seededData.teams['engineering']],
      },
    })
    createdInvitationIds.push(invitation.id)

    const rawToken = new URL(inviteUrl).searchParams.get('token')
    expect(rawToken).toBeTruthy()

    const acceptResult = await acceptInvitation({
      payload,
      req: {
        payload,
        user: null,
        headers: new Headers({ host: '127.0.0.1:3000' }),
      } as unknown as PayloadRequest,
      rawToken: rawToken!,
      mode: 'password',
      displayName: inviteeName,
      password: 'InvitedUserPass123!',
    })
    createdUserIds.push(acceptResult.user.id)

    // Existing active dev user receives new_joinee in-app notification
    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { sender: { equals: acceptResult.user.id } },
          { type: { equals: 'new_joinee' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devNotifs.totalDocs).toBe(1)
    expect(devNotifs.docs[0].title).toContain(inviteeName)

    // Queued email job created for existing members and not the new joinee
    const queuedJobs = await payload.find({
      collection: 'payload-jobs',
      where: {
        queue: { equals: NOTIFICATION_EMAIL_QUEUE },
      },
      limit: 50,
      overrideAccess: true,
    })
    const joineeJobs = queuedJobs.docs.filter(
      (j) =>
        (j.input as { type?: string; title?: string } | undefined)?.type === 'new_joinee' &&
        (j.input as { title?: string } | undefined)?.title?.includes(inviteeName),
    )
    const recipients = joineeJobs.map((j) => (j.input as { recipientId?: string })?.recipientId)
    expect(recipients).toContain(String(pmUser.id))
    expect(recipients).toContain(String(devUser.id))
    expect(recipients).not.toContain(String(acceptResult.user.id))
  })

  it('respects user activityAndUpdates.newJoinees inApp/email preferences and skipNewJoineeNotifications context', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

    // Dev disables in-app newJoinee notifications; PM disables email newJoinee notifications
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        notificationPreferences: {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          activityAndUpdates: {
            ...DEFAULT_NOTIFICATION_PREFERENCES.activityAndUpdates,
            newJoinees: { inApp: false, email: true },
          },
        },
      },
      overrideAccess: true,
    })

    await payload.update({
      collection: 'users',
      id: pmUser.id,
      data: {
        notificationPreferences: {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          activityAndUpdates: {
            ...DEFAULT_NOTIFICATION_PREFERENCES.activityAndUpdates,
            newJoinees: { inApp: true, email: false },
          },
        },
      },
      overrideAccess: true,
    })

    const joineeName = `Preference Test Joinee ${suffix}`
    const joinee = await payload.create({
      collection: 'users',
      data: {
        email: `pref-joinee-${suffix}@zoroflow.test`,
        password: 'NewJoineePass123!',
        displayName: joineeName,
        roles: [devRoleId as any],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(joinee.id)

    // Dev: no in-app notification, YES email job
    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { sender: { equals: joinee.id } },
          { type: { equals: 'new_joinee' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devNotifs.totalDocs).toBe(0)

    // PM: YES in-app notification, NO email job
    const pmNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { sender: { equals: joinee.id } },
          { type: { equals: 'new_joinee' } },
        ],
      },
      overrideAccess: true,
    })
    expect(pmNotifs.totalDocs).toBe(1)

    const queuedJobs = await payload.find({
      collection: 'payload-jobs',
      where: {
        queue: { equals: NOTIFICATION_EMAIL_QUEUE },
      },
      limit: 50,
      overrideAccess: true,
    })
    const joineeEmailRecipients = queuedJobs.docs
      .filter(
        (j) =>
          (j.input as { type?: string; title?: string } | undefined)?.type === 'new_joinee' &&
          (j.input as { title?: string } | undefined)?.title?.includes(joineeName),
      )
      .map((j) => (j.input as { recipientId?: string })?.recipientId)

    expect(joineeEmailRecipients).toContain(String(devUser.id))
    expect(joineeEmailRecipients).not.toContain(String(pmUser.id))

    // Creating a user with skipNewJoineeNotifications context flag emits neither
    const suppressedUser = await payload.create({
      collection: 'users',
      data: {
        email: `suppressed-joinee-${suffix}@zoroflow.test`,
        password: 'NewJoineePass123!',
        displayName: `Suppressed Joinee ${suffix}`,
        roles: [devRoleId as any],
        status: 'active',
      },
      context: { skipNewJoineeNotifications: true },
      overrideAccess: true,
    })
    createdUserIds.push(suppressedUser.id)

    const suppressedNotifs = await payload.find({
      collection: 'notifications',
      where: {
        sender: { equals: suppressedUser.id },
      },
      overrideAccess: true,
    })
    expect(suppressedNotifs.totalDocs).toBe(0)
  })
})
