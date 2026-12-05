// @vitest-environment node
import { getPayload, Payload, PayloadRequest } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, afterAll, afterEach, expect, vi } from 'vitest'
import { Invitations } from '@/collections/invitations'
import { Users } from '@/collections/users'
import { GOOGLE_OAUTH_STATE_COOKIE } from '@/services/googleOAuthService'
import { hashInviteToken } from '@/services/invitationService'
import { seedPermissions } from '@/seed/seedPermissions'
import type { User } from '@/payload-types'

let payload: Payload

function findCollectionEndpoint(collection: { endpoints?: unknown }, path: string, method: string) {
  const endpoints = Array.isArray(collection.endpoints) ? collection.endpoints : []
  const endpoint = endpoints.find(
    (e: { path?: string; method?: string }) =>
      e.path === path && e.method?.toLowerCase() === method.toLowerCase(),
  )
  if (!endpoint) {
    throw new Error(`Endpoint ${method.toUpperCase()} ${path} not found`)
  }
  return endpoint as {
    handler: (req: PayloadRequest) => Promise<Response>
  }
}

function extractCookieValue(setCookieHeader: string | null, cookieName: string): string | undefined {
  if (!setCookieHeader) return undefined
  const prefix = `${cookieName}=`
  for (const part of setCookieHeader.split(',')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length).split(';')[0]
    }
  }
  return undefined
}

describe('Platform, Team & Project Invitations', () => {
  let superAdminRoleId: number
  let devRoleId: number
  let pmRoleId: number
  let customInviterRoleId: number
  let customInviterAssignmentId: number

  let adminUser: User
  let devUser: User
  let pmUser: User
  let inviterUser: User
  let existingMemberUser: User

  let activeTeamId: number
  let secondTeamId: number
  let activeProjectId: number
  let archivedProjectId: number

  const createdInvitationIds: number[] = []
  const createdUserIds: number[] = []
  const createdProjectIds: number[] = []
  const createdTeamIds: number[] = []

  const origClientId = process.env.GOOGLE_CLIENT_ID
  const origClientSecret = process.env.GOOGLE_CLIENT_SECRET

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await seedPermissions(payload)

    const rolesRes = await payload.find({
      collection: 'roles',
      where: {
        slug: {
          in: ['super-admin', 'developer', 'project-manager'],
        },
      },
      depth: 0,
      limit: 10,
      overrideAccess: true,
    })

    superAdminRoleId = rolesRes.docs.find((r) => r.slug === 'super-admin')!.id
    devRoleId = rolesRes.docs.find((r) => r.slug === 'developer')!.id
    pmRoleId = rolesRes.docs.find((r) => r.slug === 'project-manager')!.id

    const suffix = Date.now()

    // Create a non-system custom role with only invitations.* permissions (no roles.manage_permissions)
    const inviterRole = await payload.create({
      collection: 'roles',
      data: {
        name: `HR Inviter ${suffix}`,
        slug: `hr-inviter-${suffix}`,
        status: 'active',
        isSystem: false,
      },
      overrideAccess: true,
    })
    customInviterRoleId = inviterRole.id

    const inviterPermsRes = await payload.find({
      collection: 'permissions',
      where: {
        slug: {
          in: ['invitations.view', 'invitations.create', 'invitations.update'],
        },
      },
      depth: 0,
      limit: 10,
      overrideAccess: true,
    })
    const inviterPermIds = inviterPermsRes.docs.map((p) => p.id)

    const assignment = await payload.create({
      collection: 'role-permissions',
      data: {
        role: customInviterRoleId,
        scope: 'all',
        permissions: inviterPermIds as number[],
      },
      overrideAccess: true,
    })
    customInviterAssignmentId = assignment.id

    adminUser = await payload.create({
      collection: 'users',
      data: {
        email: `invite-admin-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Invite Admin',
        roles: [superAdminRoleId],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(adminUser.id)

    devUser = await payload.create({
      collection: 'users',
      data: {
        email: `invite-dev-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Invite Dev',
        roles: [devRoleId],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(devUser.id)

    pmUser = await payload.create({
      collection: 'users',
      data: {
        email: `invite-pm-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Invite PM',
        roles: [pmRoleId],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(pmUser.id)

    inviterUser = await payload.create({
      collection: 'users',
      data: {
        email: `invite-hr-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'HR Inviter',
        roles: [customInviterRoleId],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(inviterUser.id)

    const teamA = await payload.create({
      collection: 'teams',
      data: {
        name: `Invite Team A ${suffix}`,
        slug: `invite-team-a-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    activeTeamId = teamA.id
    createdTeamIds.push(activeTeamId)

    const teamB = await payload.create({
      collection: 'teams',
      data: {
        name: `Invite Team B ${suffix}`,
        slug: `invite-team-b-${suffix}`,
        status: 'active',
      },
      overrideAccess: true,
    })
    secondTeamId = teamB.id
    createdTeamIds.push(secondTeamId)

    existingMemberUser = await payload.create({
      collection: 'users',
      data: {
        email: `invite-existing-${suffix}@zoroflow.test`,
        password: 'ExistingPassword123!',
        displayName: 'Existing Member',
        roles: [devRoleId],
        teams: [activeTeamId],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(existingMemberUser.id)

    const projActive = await payload.create({
      collection: 'projects',
      data: {
        title: `Invite Project ${suffix}`,
        slug: `invite-project-${suffix}`,
        owner: adminUser.id,
        team: activeTeamId,
        status: 'in-progress',
        priority: 'medium',
      },
      overrideAccess: true,
    })
    activeProjectId = projActive.id
    createdProjectIds.push(activeProjectId)

    const projArchived = await payload.create({
      collection: 'projects',
      data: {
        title: `Archived Invite Project ${suffix}`,
        slug: `archived-invite-project-${suffix}`,
        owner: adminUser.id,
        team: activeTeamId,
        status: 'archived',
        priority: 'low',
      },
      overrideAccess: true,
    })
    archivedProjectId = projArchived.id
    createdProjectIds.push(archivedProjectId)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    process.env.GOOGLE_CLIENT_ID = origClientId
    process.env.GOOGLE_CLIENT_SECRET = origClientSecret
  })

  afterAll(async () => {
    for (const id of createdInvitationIds) {
      try {
        await payload.delete({ collection: 'invitations', id, overrideAccess: true })
      } catch {}
    }
    for (const id of createdProjectIds) {
      try {
        await payload.delete({ collection: 'projects', id, overrideAccess: true })
      } catch {}
    }
    for (const id of createdUserIds) {
      try {
        await payload.delete({ collection: 'users', id, overrideAccess: true })
      } catch {}
    }
    for (const id of createdTeamIds) {
      try {
        await payload.delete({ collection: 'teams', id, overrideAccess: true })
      } catch {}
    }
    if (customInviterAssignmentId) {
      try {
        await payload.delete({
          collection: 'role-permissions',
          id: customInviterAssignmentId,
          overrideAccess: true,
        })
      } catch {}
    }
    if (customInviterRoleId) {
      try {
        await payload.delete({
          collection: 'roles',
          id: customInviterRoleId,
          overrideAccess: true,
        })
      } catch {}
    }
  })

  describe('RBAC & validation enforcement', () => {
    it('denies unauthenticated, Developer, and Project Manager users from viewing or sending invitations', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')

      const unauthRes = await sendEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        json: async () => ({ email: 'someone@zoroflow.test', roles: [devRoleId] }),
      } as unknown as PayloadRequest)
      expect(unauthRes.status).toBe(401)

      for (const actor of [devUser, pmUser]) {
        const res = await sendEndpoint.handler({
          payload,
          user: actor,
          headers: new Headers(),
          json: async () => ({ email: 'someone@zoroflow.test', roles: [devRoleId] }),
        } as unknown as PayloadRequest)
        expect(res.status).toBe(403)

        await expect(
          payload.find({
            collection: 'invitations',
            user: actor,
            overrideAccess: false,
          }),
        ).rejects.toThrow()
      }
    })

    it('prevents privilege escalation when a limited inviter attempts to assign a system role', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')

      // Attempting to invite with super-admin (isSystem=true) without roles.manage_permissions is forbidden
      const forbiddenRes = await sendEndpoint.handler({
        payload,
        user: inviterUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: `escalate-${Date.now()}@zoroflow.test`,
          roles: [superAdminRoleId],
        }),
      } as unknown as PayloadRequest)
      expect(forbiddenRes.status).toBe(403)

      // Inviting with non-system Developer role (and no team/project) succeeds
      const allowedEmail = `hr-invited-${Date.now()}@zoroflow.test`
      const okRes = await sendEndpoint.handler({
        payload,
        user: inviterUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: allowedEmail,
          roles: [devRoleId],
        }),
      } as unknown as PayloadRequest)
      expect(okRes.status).toBe(201)
      const okJson = (await okRes.json()) as { doc: { id: number } }
      createdInvitationIds.push(okJson.doc.id)
    })

    it('rejects missing role, invalid email, archived project, and duplicate pending invites', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')

      const missingRole = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({ email: `norole-${Date.now()}@zoroflow.test`, roles: [] }),
      } as unknown as PayloadRequest)
      expect(missingRole.status).toBe(400)

      const badEmail = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({ email: 'not-an-email', roles: [devRoleId] }),
      } as unknown as PayloadRequest)
      expect(badEmail.status).toBe(400)

      const archivedProjRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: `archived-${Date.now()}@zoroflow.test`,
          roles: [devRoleId],
          projects: [archivedProjectId],
        }),
      } as unknown as PayloadRequest)
      expect(archivedProjRes.status).toBe(400)

      const dupEmail = `dup-${Date.now()}@zoroflow.test`
      const firstRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({ email: dupEmail, roles: [devRoleId] }),
      } as unknown as PayloadRequest)
      expect(firstRes.status).toBe(201)
      const firstJson = (await firstRes.json()) as { doc: { id: number } }
      createdInvitationIds.push(firstJson.doc.id)

      const secondRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({ email: dupEmail.toUpperCase(), roles: [devRoleId] }),
      } as unknown as PayloadRequest)
      expect(secondRes.status).toBe(409)
    })
  })

  describe('Invite creation, verification, and password acceptance', () => {
    it('creates a platform-only invite (no team or project) and onboards a new user with password', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')
      const verifyEndpoint = findCollectionEndpoint(Invitations, '/verify', 'get')
      const acceptEndpoint = findCollectionEndpoint(Invitations, '/accept', 'post')

      const targetEmail = `platform-only-${Date.now()}@zoroflow.test`
      const sendRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: targetEmail,
          displayName: 'Platform Only User',
          roles: [devRoleId],
          message: 'Welcome aboard!',
        }),
      } as unknown as PayloadRequest)

      expect(sendRes.status).toBe(201)
      const sendJson = (await sendRes.json()) as {
        doc: { id: number; tokenHash?: string }
        inviteUrl: string
      }
      createdInvitationIds.push(sendJson.doc.id)

      const rawToken = new URL(sendJson.inviteUrl).searchParams.get('token')!
      expect(rawToken).toBeTruthy()
      expect(sendJson.doc.tokenHash).toBeUndefined()

      // Stored tokenHash matches SHA-256 of rawToken, not rawToken itself
      const rawDbInvite = await payload.db.findOne({
        collection: 'invitations',
        where: { id: { equals: sendJson.doc.id } },
      })
      expect((rawDbInvite as { tokenHash?: string }).tokenHash).toBe(hashInviteToken(rawToken))
      expect((rawDbInvite as { tokenHash?: string }).tokenHash).not.toBe(rawToken)

      // Public verify returns invite details
      const verifyRes = await verifyEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        searchParams: new URLSearchParams({ token: rawToken }),
      } as unknown as PayloadRequest)
      expect(verifyRes.status).toBe(200)
      const verifyJson = (await verifyRes.json()) as {
        valid: boolean
        invitation: {
          email: string
          roles: string[]
          teams: string[]
          projects: string[]
          existingUser: boolean
        }
      }
      expect(verifyJson.valid).toBe(true)
      expect(verifyJson.invitation.email).toBe(targetEmail)
      expect(verifyJson.invitation.roles).toContain('Developer')
      expect(verifyJson.invitation.teams).toEqual([])
      expect(verifyJson.invitation.projects).toEqual([])
      expect(verifyJson.invitation.existingUser).toBe(false)

      // Accept with password creates user and issues session cookie
      const acceptRes = await acceptEndpoint.handler({
        payload,
        user: null,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          token: rawToken,
          mode: 'password',
          displayName: 'Platform Only User',
          password: 'NewUserPass123!',
        }),
      } as unknown as PayloadRequest)
      expect(acceptRes.status).toBe(200)
      const acceptJson = (await acceptRes.json()) as {
        success: boolean
        user: { id: number; email: string }
      }
      expect(acceptJson.success).toBe(true)
      expect(acceptJson.user.email).toBe(targetEmail)
      createdUserIds.push(acceptJson.user.id)

      const cookieHeader = acceptRes.headers.get('set-cookie') || ''
      expect(cookieHeader).toContain(`${payload.config.cookiePrefix}-token=`)

      const createdUser = await payload.findByID({
        collection: 'users',
        id: acceptJson.user.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(createdUser.status).toBe('active')
      expect(createdUser.roles).toEqual([devRoleId])
      expect(createdUser.teams || []).toEqual([])

      // Token is single-use and cannot be verified or accepted again
      const reuseRes = await acceptEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        json: async () => ({
          token: rawToken,
          mode: 'password',
          password: 'NewUserPass123!',
        }),
      } as unknown as PayloadRequest)
      expect(reuseRes.status).toBe(404)
    })

    it('creates an invite with role, optional team, and optional project and assigns all on acceptance', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')
      const acceptEndpoint = findCollectionEndpoint(Invitations, '/accept', 'post')

      const targetEmail = `team-proj-${Date.now()}@zoroflow.test`
      const sendRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: targetEmail,
          roles: [pmRoleId],
          teams: [activeTeamId],
          projects: [activeProjectId],
        }),
      } as unknown as PayloadRequest)
      expect(sendRes.status).toBe(201)
      const sendJson = (await sendRes.json()) as { doc: { id: number }; inviteUrl: string }
      createdInvitationIds.push(sendJson.doc.id)

      const rawToken = new URL(sendJson.inviteUrl).searchParams.get('token')!

      const acceptRes = await acceptEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        json: async () => ({
          token: rawToken,
          mode: 'password',
          displayName: 'Team Project Member',
          password: 'TeamProjPass123!',
        }),
      } as unknown as PayloadRequest)
      expect(acceptRes.status).toBe(200)
      const acceptJson = (await acceptRes.json()) as { user: { id: number } }
      createdUserIds.push(acceptJson.user.id)

      const createdUser = await payload.findByID({
        collection: 'users',
        id: acceptJson.user.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(createdUser.roles).toEqual([pmRoleId])
      expect(createdUser.teams).toEqual([activeTeamId])

      const updatedProject = await payload.findByID({
        collection: 'projects',
        id: activeProjectId,
        depth: 0,
        overrideAccess: true,
      })
      expect(updatedProject.members).toContain(acceptJson.user.id)
    })
  })

  describe('Accepting invite via Google OAuth & Existing User merge', () => {
    it('accepts an invitation via Google OAuth (mode=invite), creates user with linked Google account, and signs them in', async () => {
      process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com'
      process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret'

      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')
      const authorizeEndpoint = findCollectionEndpoint(Users, '/oauth/google/authorize', 'get')
      const callbackEndpoint = findCollectionEndpoint(Users, '/oauth/google/callback', 'get')

      const invitedEmail = `google-onboard-${Date.now()}@zoroflow.test`
      const sendRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: invitedEmail,
          roles: [devRoleId],
          teams: [secondTeamId],
          projects: [activeProjectId],
        }),
      } as unknown as PayloadRequest)
      expect(sendRes.status).toBe(201)
      const sendJson = (await sendRes.json()) as { doc: { id: number }; inviteUrl: string }
      createdInvitationIds.push(sendJson.doc.id)

      const rawToken = new URL(sendJson.inviteUrl).searchParams.get('token')!

      const authRes = await authorizeEndpoint.handler({
        payload,
        user: null,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        searchParams: new URLSearchParams({
          mode: 'invite',
          inviteToken: rawToken,
          redirect: '/admin',
        }),
      } as unknown as PayloadRequest)
      expect(authRes.status).toBe(302)
      const authUrl = new URL(authRes.headers.get('location')!)
      expect(authUrl.origin).toBe('https://accounts.google.com')
      const stateParam = authUrl.searchParams.get('state')!
      const stateCookie = extractCookieValue(
        authRes.headers.get('set-cookie'),
        GOOGLE_OAUTH_STATE_COOKIE,
      )
      expect(stateCookie).toBeTruthy()

      const googleSub = `sub-invite-${Date.now()}`
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input)
        if (url.includes('oauth2.googleapis.com/token')) {
          return new Response(JSON.stringify({ access_token: 'mock-invite-access-token' }), {
            status: 200,
          })
        }
        if (url.includes('openidconnect.googleapis.com/v1/userinfo')) {
          return new Response(
            JSON.stringify({
              sub: googleSub,
              email: 'personal-google@gmail.com',
              email_verified: true,
              name: 'Google Invited User',
            }),
            { status: 200 },
          )
        }
        throw new Error(`Unexpected fetch URL: ${url}`)
      })

      const cbRes = await callbackEndpoint.handler({
        payload,
        user: null,
        headers: new Headers({
          host: '127.0.0.1:3000',
          cookie: `${GOOGLE_OAUTH_STATE_COOKIE}=${stateCookie}`,
        }),
        searchParams: new URLSearchParams({ code: 'invite-auth-code', state: stateParam }),
      } as unknown as PayloadRequest)
      expect(cbRes.status).toBe(302)
      expect(cbRes.headers.get('location')).toBe('http://127.0.0.1:3000/admin')
      expect(cbRes.headers.get('set-cookie')).toContain(`${payload.config.cookiePrefix}-token=`)

      const usersFound = await payload.find({
        collection: 'users',
        where: { email: { equals: invitedEmail } },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      })
      expect(usersFound.docs).toHaveLength(1)
      const onboardedUser = usersFound.docs[0]
      createdUserIds.push(onboardedUser.id)

      expect(onboardedUser.roles).toEqual([devRoleId])
      expect(onboardedUser.teams).toEqual([secondTeamId])
      expect(onboardedUser.googleAccount?.googleId).toBe(googleSub)
      expect(onboardedUser.googleAccount?.email).toBe('personal-google@gmail.com')

      const updatedProject = await payload.findByID({
        collection: 'projects',
        id: activeProjectId,
        depth: 0,
        overrideAccess: true,
      })
      expect(updatedProject.members).toContain(onboardedUser.id)
    })

    it('merges roles, teams, and projects additively for an existing user only after authentication', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')
      const acceptEndpoint = findCollectionEndpoint(Invitations, '/accept', 'post')

      const sendRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: existingMemberUser.email,
          roles: [pmRoleId],
          teams: [secondTeamId],
          projects: [activeProjectId],
        }),
      } as unknown as PayloadRequest)
      expect(sendRes.status).toBe(201)
      const sendJson = (await sendRes.json()) as { doc: { id: number }; inviteUrl: string }
      createdInvitationIds.push(sendJson.doc.id)

      const rawToken = new URL(sendJson.inviteUrl).searchParams.get('token')!

      // Reject unauthenticated session acceptance or wrong password for existing user
      const unauthSessionRes = await acceptEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        json: async () => ({ token: rawToken, mode: 'session' }),
      } as unknown as PayloadRequest)
      expect(unauthSessionRes.status).toBe(401)

      const wrongPassRes = await acceptEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        json: async () => ({
          token: rawToken,
          mode: 'password',
          password: 'WrongPassword!',
        }),
      } as unknown as PayloadRequest)
      expect(wrongPassRes.status).toBe(401)

      // Accept as authenticated existing user (mode: 'session')
      const acceptRes = await acceptEndpoint.handler({
        payload,
        user: existingMemberUser,
        headers: new Headers(),
        json: async () => ({
          token: rawToken,
          mode: 'session',
        }),
      } as unknown as PayloadRequest)
      expect(acceptRes.status).toBe(200)

      const updatedUser = await payload.findByID({
        collection: 'users',
        id: existingMemberUser.id,
        depth: 0,
        overrideAccess: true,
      })

      // Existing Developer role and Team A are preserved alongside new PM role and Team B
      expect(updatedUser.roles).toEqual(expect.arrayContaining([devRoleId, pmRoleId]))
      expect(updatedUser.teams).toEqual(expect.arrayContaining([activeTeamId, secondTeamId]))

      const updatedProject = await payload.findByID({
        collection: 'projects',
        id: activeProjectId,
        depth: 0,
        overrideAccess: true,
      })
      expect(updatedProject.members).toContain(existingMemberUser.id)
    })
  })

  describe('Resend and Revoke lifecycle', () => {
    it('rotates token on resend and blocks acceptance after revoke', async () => {
      const sendEndpoint = findCollectionEndpoint(Invitations, '/send', 'post')
      const resendEndpoint = findCollectionEndpoint(Invitations, '/:id/resend', 'post')
      const revokeEndpoint = findCollectionEndpoint(Invitations, '/:id/revoke', 'post')
      const verifyEndpoint = findCollectionEndpoint(Invitations, '/verify', 'get')

      const sendRes = await sendEndpoint.handler({
        payload,
        user: adminUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        json: async () => ({
          email: `lifecycle-${Date.now()}@zoroflow.test`,
          roles: [devRoleId],
        }),
      } as unknown as PayloadRequest)
      const sendJson = (await sendRes.json()) as { doc: { id: number }; inviteUrl: string }
      createdInvitationIds.push(sendJson.doc.id)
      const firstToken = new URL(sendJson.inviteUrl).searchParams.get('token')!

      // Non-admin cannot resend or revoke
      const forbiddenResend = await resendEndpoint.handler({
        payload,
        user: devUser,
        routeParams: { id: sendJson.doc.id },
        headers: new Headers(),
      } as unknown as PayloadRequest)
      expect(forbiddenResend.status).toBe(403)

      // Admin resends -> rotates token
      const resendRes = await resendEndpoint.handler({
        payload,
        user: adminUser,
        routeParams: { id: sendJson.doc.id },
        headers: new Headers({ host: '127.0.0.1:3000' }),
      } as unknown as PayloadRequest)
      expect(resendRes.status).toBe(200)
      const resendJson = (await resendRes.json()) as { inviteUrl: string }
      const secondToken = new URL(resendJson.inviteUrl).searchParams.get('token')!
      expect(secondToken).not.toBe(firstToken)

      // Old token no longer verifies
      const oldVerify = await verifyEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        searchParams: new URLSearchParams({ token: firstToken }),
      } as unknown as PayloadRequest)
      expect(oldVerify.status).toBe(404)

      // New token verifies
      const newVerify = await verifyEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        searchParams: new URLSearchParams({ token: secondToken }),
      } as unknown as PayloadRequest)
      expect(newVerify.status).toBe(200)

      // Admin revokes invitation
      const revokeRes = await revokeEndpoint.handler({
        payload,
        user: adminUser,
        routeParams: { id: sendJson.doc.id },
        headers: new Headers(),
      } as unknown as PayloadRequest)
      expect(revokeRes.status).toBe(200)

      // Revoked token cannot be verified
      const revokedVerify = await verifyEndpoint.handler({
        payload,
        user: null,
        headers: new Headers(),
        searchParams: new URLSearchParams({ token: secondToken }),
      } as unknown as PayloadRequest)
      expect(revokedVerify.status).toBe(404)
    })
  })
})
