import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'
import { createLexicalContent, createLexicalWithMention } from '@/fields/defaultLexical'
import { Notifications } from '@/collections/notifications'

let payload: Payload

describe('In-App Notifications System', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any
  let sampleProjectId: number | string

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

    sampleProjectId = seededData.projects['zoroflow-core']
  })

  it('triggers task_assigned notification when a task is assigned to a user', async () => {
    const slug = `task-assigned-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Implement Notification Center Dropdown',
        slug,
        assignee: devUser.id,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'high',
        project: sampleProjectId as number,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // Find notifications for devUser
    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { task: { equals: task.id } },
          { type: { equals: 'task_assigned' } },
        ],
      },
      overrideAccess: true,
    })

    expect(devNotifs.totalDocs).toBe(1)
    const notif = devNotifs.docs[0]
    expect(notif.type).toBe('task_assigned')
    expect(notif.title).toContain('Implement Notification Center Dropdown')
    expect(notif.read).toBe(false)
    const senderId = typeof notif.sender === 'object' ? notif.sender?.id : notif.sender
    expect(senderId).toBe(pmUser.id)
  })

  it('suppresses notification on self-assignment', async () => {
    const slug = `self-assigned-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Self Assigned Developer Investigation',
        slug,
        assignee: devUser.id,
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'medium',
        project: sampleProjectId as number,
      },
      user: devUser,
      overrideAccess: false,
    })

    const selfNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { task: { equals: task.id } },
          { type: { equals: 'task_assigned' } },
        ],
      },
      overrideAccess: true,
    })

    expect(selfNotifs.totalDocs).toBe(0)
  })

  it('triggers task_completed notification to creator when someone else completes the task', async () => {
    // 1. PM creates a task
    const slug = `task-completed-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task Created by PM to be completed by Dev',
        slug,
        assignee: devUser.id,
        status: seededData.taskStatuses['in-progress'] as number,
        priority: 'urgent',
        project: sampleProjectId as number,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // 2. Dev completes the task
    await payload.update({
      collection: 'tasks',
      id: task.id,
      data: {
        status: seededData.taskStatuses['completed'] as number,
      },
      user: devUser,
      overrideAccess: false,
    })

    // 3. PM receives task_completed notification
    const pmNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { task: { equals: task.id } },
          { type: { equals: 'task_completed' } },
        ],
      },
      overrideAccess: true,
    })

    expect(pmNotifs.totalDocs).toBe(1)
    const completedNotif = pmNotifs.docs[0]
    expect(completedNotif.type).toBe('task_completed')
    expect(completedNotif.title).toContain('Task completed')
    const senderId =
      typeof completedNotif.sender === 'object'
        ? completedNotif.sender?.id
        : completedNotif.sender
    expect(senderId).toBe(devUser.id)
  })

  it('triggers mention notification from richText task description and suppresses self-mention', async () => {
    // PM mentions Dev and PM (self-mention) in task description
    const richContent = {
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
              { type: 'text', text: ' please check in with ', version: 1 },
              {
                type: 'mention',
                userId: pmUser.id, // self-mention by PM
                mentionName: 'pm',
                text: '@pm',
                version: 1,
              },
            ],
          },
        ],
      },
    }

    const slug = `task-mentions-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const task = await payload.create({
      collection: 'tasks',
      data: {
        title: 'Task With RichText Description Mentions',
        slug,
        status: seededData.taskStatuses['todo'] as number,
        priority: 'medium',
        description: richContent,
        project: sampleProjectId as number,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // Dev should receive mention notification
    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { task: { equals: task.id } },
          { type: { equals: 'mention' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devNotifs.totalDocs).toBe(1)

    // PM should NOT receive self-mention notification
    const pmSelfNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { task: { equals: task.id } },
          { type: { equals: 'mention' } },
        ],
      },
      overrideAccess: true,
    })
    expect(pmSelfNotifs.totalDocs).toBe(0)
  })

  it('triggers comment mention notification when user is mentioned in a comment', async () => {
    const comment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalWithMention(
          'Please verify this change ',
          devUser.id,
          'dev',
          ' ASAP.'
        ),
        project: sampleProjectId as number,
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { comment: { equals: comment.id } },
          { type: { equals: 'mention' } },
        ],
      },
      overrideAccess: true,
    })

    expect(devNotifs.totalDocs).toBe(1)
    expect(devNotifs.docs[0].type).toBe('mention')
  })

  it('triggers comment_reply notification to author of parent comment', async () => {
    // 1. PM creates parent comment
    const parentComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Does anyone have thoughts on the caching architecture?'),
        project: sampleProjectId as number,
        author: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })

    // 2. Dev replies to PM's comment
    const replyComment = await payload.create({
      collection: 'comments',
      data: {
        content: createLexicalContent('Redis or Next.js fetch cache will work well.'),
        parentComment: parentComment.id,
        author: devUser.id,
      },
      user: devUser,
      overrideAccess: false,
    })

    // 3. PM receives comment_reply notification
    const pmNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { comment: { equals: replyComment.id } },
          { type: { equals: 'comment_reply' } },
        ],
      },
      overrideAccess: true,
    })

    expect(pmNotifs.totalDocs).toBe(1)
    expect(pmNotifs.docs[0].type).toBe('comment_reply')
    expect(pmNotifs.docs[0].title).toContain('New reply to your comment')
  })

  it('enforces strict scoped read access: users can ONLY see their own notifications', async () => {
    // Dev reads notifications via standard API (overrideAccess: false)
    const devView = await payload.find({
      collection: 'notifications',
      user: devUser,
      overrideAccess: false,
    })

    expect(devView.docs.length).toBeGreaterThan(0)
    for (const notif of devView.docs) {
      const recipientId =
        typeof notif.recipient === 'object' ? notif.recipient?.id : notif.recipient
      expect(recipientId).toBe(devUser.id)
    }

    // PM reads notifications via standard API
    const pmView = await payload.find({
      collection: 'notifications',
      user: pmUser,
      overrideAccess: false,
    })

    expect(pmView.docs.length).toBeGreaterThan(0)
    for (const notif of pmView.docs) {
      const recipientId =
        typeof notif.recipient === 'object' ? notif.recipient?.id : notif.recipient
      expect(recipientId).toBe(pmUser.id)
    }
  })

  it('allows user to update their own notification (mark as read) and automatically sets readAt', async () => {
    // 1. Get an unread notification for devUser
    const unreadNotif = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { read: { equals: false } },
        ],
      },
      user: devUser,
      overrideAccess: false,
      limit: 1,
    })

    expect(unreadNotif.totalDocs).toBeGreaterThan(0)
    const target = unreadNotif.docs[0]
    expect(target.read).toBe(false)
    expect(target.readAt).toBeFalsy()

    // 2. Mark as read
    const updated = await payload.update({
      collection: 'notifications',
      id: target.id,
      data: {
        read: true,
      },
      user: devUser,
      overrideAccess: false,
    })

    expect(updated.read).toBe(true)
    expect(updated.readAt).toBeDefined()
    expect(new Date(updated.readAt!).getTime()).not.toBeNaN()
  })

  it('prevents a user from updating another user’s notification', async () => {
    // Find a notification belonging to PM
    const pmNotif = await payload.find({
      collection: 'notifications',
      where: {
        recipient: { equals: pmUser.id },
      },
      overrideAccess: true,
      limit: 1,
    })
    expect(pmNotif.totalDocs).toBeGreaterThan(0)
    const target = pmNotif.docs[0]

    // Dev tries to update PM's notification
    await expect(
      payload.update({
        collection: 'notifications',
        id: target.id,
        data: {
          read: true,
        },
        user: devUser,
        overrideAccess: false,
      })
    ).rejects.toThrow()
  })

  it('prevents modifying immutable notification fields (recipient and type)', async () => {
    const devNotif = await payload.find({
      collection: 'notifications',
      where: {
        recipient: { equals: devUser.id },
      },
      overrideAccess: true,
      limit: 1,
    })
    const target = devNotif.docs[0]

    // Attempt to tamper with recipient
    await expect(
      payload.update({
        collection: 'notifications',
        id: target.id,
        data: {
          recipient: pmUser.id,
        } as any,
        user: devUser,
        overrideAccess: false,
      })
    ).rejects.toThrow(/recipient cannot be modified/i)

    // Attempt to tamper with type
    await expect(
      payload.update({
        collection: 'notifications',
        id: target.id,
        data: {
          type: 'system',
        } as any,
        user: devUser,
        overrideAccess: false,
      })
    ).rejects.toThrow(/type cannot be modified/i)
  })

  it('supports unread-count and mark-all-read endpoints', async () => {
    const endpoints = Array.isArray(Notifications.endpoints) ? Notifications.endpoints : []
    const unreadCountEndpoint = endpoints.find((e: any) => e.path === '/unread-count')
    const markAllReadEndpoint = endpoints.find((e: any) => e.path === '/mark-all-read')

    expect(unreadCountEndpoint).toBeDefined()
    expect(markAllReadEndpoint).toBeDefined()

    // 1. Unauthenticated request to /unread-count returns 401
    const unauthReq: any = { payload, user: null }
    const unauthCountRes = await unreadCountEndpoint!.handler(unauthReq)
    expect(unauthCountRes.status).toBe(401)

    // 2. Authenticated request for devUser
    const authDevReq: any = { payload, user: devUser }
    const devCountRes = await unreadCountEndpoint!.handler(authDevReq)
    expect(devCountRes.status).toBe(200)
    const devCountData = await devCountRes.json()
    expect(typeof devCountData.unreadCount).toBe('number')

    // 3. Authenticated request to /mark-all-read
    const markReadRes = await markAllReadEndpoint!.handler(authDevReq)
    expect(markReadRes.status).toBe(200)
    const markReadData = await markReadRes.json()
    expect(markReadData.success).toBe(true)
    expect(typeof markReadData.updatedCount).toBe('number')

    // 4. Confirm unread count is now 0 for devUser
    const afterCountRes = await unreadCountEndpoint!.handler(authDevReq)
    const afterCountData = await afterCountRes.json()
    expect(afterCountData.unreadCount).toBe(0)
  })

  it('allows user to delete their own notification and prevents deleting others’', async () => {
    // 1. Dev creates a notification for themselves via seeding or helper, let's find one
    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        recipient: { equals: devUser.id },
      },
      overrideAccess: true,
      limit: 1,
    })
    const notifToDelete = devNotifs.docs[0]

    // 2. Dev deletes their own notification
    const deleteResult = await payload.delete({
      collection: 'notifications',
      id: notifToDelete.id,
      user: devUser,
      overrideAccess: false,
    })
    expect(deleteResult.id).toBe(notifToDelete.id)

    // 3. Dev tries to delete PM's notification
    const pmNotifs = await payload.find({
      collection: 'notifications',
      where: {
        recipient: { equals: pmUser.id },
      },
      overrideAccess: true,
      limit: 1,
    })
    const pmTarget = pmNotifs.docs[0]

    await expect(
      payload.delete({
        collection: 'notifications',
        id: pmTarget.id,
        user: devUser,
        overrideAccess: false,
      })
    ).rejects.toThrow()
  })

  it('allows Super Admin to view all notifications across all recipients without overrideAccess', async () => {
    const adminView = await payload.find({
      collection: 'notifications',
      user: adminUser,
      overrideAccess: false,
    })

    expect(adminView.totalDocs).toBeGreaterThanOrEqual(2)

    const recipients = adminView.docs.map((n) =>
      typeof n.recipient === 'object' ? (n.recipient as any)?.id : n.recipient
    )

    expect(recipients).toContain(devUser.id)
    expect(recipients).toContain(pmUser.id)
  })

  it('allows Super Admin to update and delete any notification without overrideAccess', async () => {
    // 1. Create a notification for devUser
    const notif = await payload.create({
      collection: 'notifications',
      data: {
        title: 'Super Admin Manage Test',
        type: 'system',
        recipient: devUser.id,
        read: false,
      },
      overrideAccess: true,
    })

    // 2. Super Admin updates it
    const updated = await payload.update({
      collection: 'notifications',
      id: notif.id,
      data: {
        read: true,
      },
      user: adminUser,
      overrideAccess: false,
    })
    expect(updated.read).toBe(true)

    // 3. Super Admin deletes it
    const deleted = await payload.delete({
      collection: 'notifications',
      id: notif.id,
      user: adminUser,
      overrideAccess: false,
    })
    expect(deleted.id).toBe(notif.id)
  })

  it('triggers project_invitation notifications on project creation and member addition, suppressing self-notifications', async () => {
    const slug = `proj-notif-create-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const project = await payload.create({
      collection: 'projects',
      data: {
        title: 'Project Notifications Alpha',
        slug,
        status: 'planning',
        priority: 'high',
        owner: pmUser.id,
        members: [devUser.id],
      },
      user: adminUser,
      overrideAccess: false,
    })

    // PM (owner) and Dev (member) should each receive a project_invitation notification
    const pmNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { project: { equals: project.id } },
          { type: { equals: 'project_invitation' } },
        ],
      },
      overrideAccess: true,
    })
    expect(pmNotifs.totalDocs).toBe(1)
    expect(pmNotifs.docs[0].title).toContain('owner of project')

    const devNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { project: { equals: project.id } },
          { type: { equals: 'project_invitation' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devNotifs.totalDocs).toBe(1)
    expect(devNotifs.docs[0].title).toContain('added to project')

    // Admin (actor) should not receive self-notifications even if creating for themselves
    const selfProjSlug = `proj-self-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const selfProject = await payload.create({
      collection: 'projects',
      data: {
        title: 'PM Self Owned Project',
        slug: selfProjSlug,
        status: 'planning',
        priority: 'low',
        owner: pmUser.id,
      },
      user: pmUser,
      overrideAccess: false,
    })
    const pmSelfNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { project: { equals: selfProject.id } },
        ],
      },
      overrideAccess: true,
    })
    expect(pmSelfNotifs.totalDocs).toBe(0)
  })

  it('triggers project_updated, member removal, and description mention notifications on project update', async () => {
    const slug = `proj-notif-update-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const project = await payload.create({
      collection: 'projects',
      data: {
        title: 'Project Update Events',
        slug,
        status: 'planning',
        priority: 'medium',
        owner: pmUser.id,
        members: [devUser.id],
      },
      user: pmUser,
      overrideAccess: false,
    })

    // Admin updates status, removes devUser, and mentions devUser in description
    await payload.update({
      collection: 'projects',
      id: project.id,
      data: {
        status: 'in-progress',
        members: [],
        description: createLexicalWithMention('Checking in with ', devUser.id, 'dev', ' on scope.'),
      },
      user: adminUser,
      overrideAccess: false,
    })

    // PM (owner) receives project_updated notification
    const pmUpdateNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { project: { equals: project.id } },
          { type: { equals: 'project_updated' } },
        ],
      },
      overrideAccess: true,
    })
    expect(pmUpdateNotifs.totalDocs).toBe(1)
    expect(pmUpdateNotifs.docs[0].message).toContain('in-progress')

    // Dev receives removal project_updated notification and description mention notification
    const devUpdateNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { project: { equals: project.id } },
          { type: { equals: 'project_updated' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devUpdateNotifs.totalDocs).toBe(1)
    expect(devUpdateNotifs.docs[0].title).toContain('removed from project')

    const devMentionNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { project: { equals: project.id } },
          { type: { equals: 'mention' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devMentionNotifs.totalDocs).toBe(1)
  })

  it('triggers team_membership and team_updated notifications on team manager and status changes', async () => {
    const teamSlug = `team-notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const team = await payload.create({
      collection: 'teams',
      data: {
        name: 'Platform Security',
        slug: teamSlug,
        manager: pmUser.id,
        status: 'active',
      },
      user: adminUser,
      overrideAccess: false,
    })

    // PM receives team manager assignment notification
    const managerAssignNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { team: { equals: team.id } },
          { type: { equals: 'team_membership' } },
        ],
      },
      overrideAccess: true,
    })
    expect(managerAssignNotifs.totalDocs).toBe(1)
    expect(managerAssignNotifs.docs[0].title).toContain('manager of team')

    // Add devUser to this team via user update
    const devTeams = (devUser.teams || []).map((t: any) => (typeof t === 'object' ? t.id : t))
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        teams: [...devTeams, team.id],
      },
      user: adminUser,
      overrideAccess: false,
    })

    // Dev and PM (team manager) both receive team_membership notifications
    const devJoinNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { team: { equals: team.id } },
          { type: { equals: 'team_membership' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devJoinNotifs.totalDocs).toBe(1)
    expect(devJoinNotifs.docs[0].title).toContain('added to team')

    const pmMemberJoinedNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: pmUser.id } },
          { team: { equals: team.id } },
          { type: { equals: 'team_membership' } },
        ],
      },
      overrideAccess: true,
    })
    expect(pmMemberJoinedNotifs.totalDocs).toBe(2)

    // Update team status to inactive -> notifies active team member (devUser) and manager (pmUser)
    await payload.update({
      collection: 'teams',
      id: team.id,
      data: {
        status: 'inactive',
      },
      user: adminUser,
      overrideAccess: false,
    })

    const devTeamStatusNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { team: { equals: team.id } },
          { type: { equals: 'team_updated' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devTeamStatusNotifs.totalDocs).toBe(1)
    expect(devTeamStatusNotifs.docs[0].message).toContain('inactive')

    // Remove devUser from the team -> devUser receives team_updated removal notice
    await payload.update({
      collection: 'users',
      id: devUser.id,
      data: {
        teams: devTeams,
      },
      user: adminUser,
      overrideAccess: false,
    })

    const devRemovedNotifs = await payload.find({
      collection: 'notifications',
      where: {
        and: [
          { recipient: { equals: devUser.id } },
          { team: { equals: team.id } },
          { type: { equals: 'team_updated' } },
        ],
      },
      overrideAccess: true,
    })
    expect(devRemovedNotifs.totalDocs).toBe(2)
  })
})
