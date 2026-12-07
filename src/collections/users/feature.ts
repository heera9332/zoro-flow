import crypto from 'crypto'
import type { CollectionConfig, PayloadRequest, Where } from 'payload'
import type { User } from '@/payload-types'
import { getRelationId, hasPermission } from '@/access/rbac'
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  deepMergePreferences,
} from '@/constants/notificationPreferences'
import {
  authenticateWithGoogleProfile,
  buildGoogleAuthorizeUrl,
  buildOAuthStateCookieHeader,
  connectGoogleAccountToUser,
  disconnectGoogleAccountFromUser,
  exchangeCodeForGoogleProfile,
  formatGoogleConnectionStatus,
  generatePkcePair,
  getGoogleOAuthConfig,
  GoogleAccountError,
  readOAuthStateCookie,
  resolveGoogleRedirectUri,
  resolveRequestOrigin,
  resolveSafeOAuthRedirect,
  signGoogleOAuthState,
  verifyGoogleOAuthState,
} from '@/services/googleOAuthService'
import {
  acceptInvitation,
  InvitationError,
  verifyInvitationToken,
} from '@/services/invitationService'
import {
  createBulkNotifications,
  type CreateNotificationOptions,
} from '@/services/notificationService'

export { DEFAULT_NOTIFICATION_PREFERENCES, deepMergePreferences }

/**
 * Reverts self-modified privileged fields (`roles`, `teams`, `status`) when the actor lacks `roles.manage_permissions`.
 */
export async function preventSelfPrivilegeEscalation({
  data,
  req,
  originalDoc,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
  originalDoc: Record<string, unknown>
}): Promise<void> {
  if (!req.user) return
  if (req.context?.allowInvitationRoleTeamGrant) return

  const isSelf = String(req.user.id) === String(originalDoc.id)
  const canManageRoles = await hasPermission(req, 'roles.manage_permissions')

  if (isSelf && !canManageRoles) {
    if ('roles' in data) {
      data.roles = originalDoc.roles
    }
    if ('teams' in data) {
      data.teams = originalDoc.teams
    }
    if ('status' in data) {
      data.status = originalDoc.status
    }
  }
}

/**
 * Prevents direct mutation of `googleAccount` outside trusted OAuth service operations.
 */
export function protectGoogleAccountFields({
  data,
  req,
  operation,
  originalDoc,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
  operation: 'create' | 'update'
  originalDoc?: Record<string, unknown>
}): void {
  if (req.context?.allowGoogleAccountMutation) return

  if (operation === 'update' && originalDoc && 'googleAccount' in data) {
    data.googleAccount = originalDoc.googleAccount
  } else if (operation === 'create' && 'googleAccount' in data) {
    delete data.googleAccount
  }
}

/**
 * Flattens virtual `notificationPreferences` payload into per-category group fields before persistence.
 */
export function syncNotificationPreferencesInput(data: Record<string, unknown>): void {
  const prefs = data?.notificationPreferences
  if (!prefs || typeof prefs !== 'object') return

  for (const [catKey, catValue] of Object.entries(prefs as Record<string, unknown>)) {
    const existingGroup =
      data[catKey] && typeof data[catKey] === 'object'
        ? (data[catKey] as Record<string, unknown>)
        : {}
    const incomingGroup =
      catValue && typeof catValue === 'object' ? (catValue as Record<string, unknown>) : {}

    data[catKey] = {
      ...existingGroup,
      ...incomingGroup,
    }
  }
}

/**
 * Computes virtual `notificationPreferences` from stored category groups on read.
 */
export function hydrateNotificationPreferences(doc: Record<string, unknown>): void {
  doc.notificationPreferences = deepMergePreferences(DEFAULT_NOTIFICATION_PREFERENCES, {
    accountAndSecurity: doc.accountAndSecurity,
    projects: doc.projects,
    issuesAndTasks: doc.issuesAndTasks,
    commentsAndMentions: doc.commentsAndMentions,
    assignments: doc.assignments,
    activityAndUpdates: doc.activityAndUpdates,
    approvals: doc.approvals,
    deadlinesAndReminders: doc.deadlinesAndReminders,
    billingAndPayments: doc.billingAndPayments,
    systemAndInfrastructure: doc.systemAndInfrastructure,
    productUpdates: doc.productUpdates,
    marketing: doc.marketing,
  })
}

export const usersEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/notification-preferences',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const user = await req.payload.findByID({
        collection: 'users',
        id: req.user.id,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const preferences = deepMergePreferences(
        DEFAULT_NOTIFICATION_PREFERENCES,
        user?.notificationPreferences
      )

      return Response.json({ preferences })
    },
  },
  {
    path: '/notification-preferences',
    method: 'patch',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      let body: Record<string, unknown> | undefined
      try {
        const rawReq = req as PayloadRequest & { data?: unknown; body?: unknown }
        body =
          typeof req.json === 'function'
            ? ((await req.json()) as Record<string, unknown>)
            : ((rawReq.data || rawReq.body) as Record<string, unknown>)
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }

      if (!body || typeof body !== 'object') {
        return Response.json({ error: 'Invalid preferences payload' }, { status: 400 })
      }

      const existingUser = await req.payload.findByID({
        collection: 'users',
        id: req.user.id,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const currentMerged = deepMergePreferences(
        DEFAULT_NOTIFICATION_PREFERENCES,
        existingUser?.notificationPreferences
      )

      const incomingPreferences = (body.preferences || body) as Record<string, unknown>
      const updatedPreferences = deepMergePreferences(currentMerged, incomingPreferences)

      const updatedUser = await req.payload.update({
        collection: 'users',
        id: req.user.id,
        data: {
          notificationPreferences: updatedPreferences,
        },
        overrideAccess: true,
        req,
      })

      return Response.json({
        success: true,
        preferences: updatedUser.notificationPreferences,
      })
    },
  },
  {
    path: '/mention-search',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const query = (
        req.searchParams?.get('query') ||
        (typeof req.query?.query === 'string' ? req.query.query : '') ||
        ''
      ).trim()

      const where: Where = {
        status: { equals: 'active' },
      }

      if (query) {
        where.or = [{ displayName: { contains: query } }, { email: { contains: query } }]
      }

      const results = await req.payload.find({
        collection: 'users',
        where,
        depth: 0,
        limit: 20,
        overrideAccess: true,
      })

      const users = results.docs.map((u) => ({
        id: u.id,
        displayName: u.displayName || '',
        email: u.email,
      }))

      return Response.json({ docs: users, users })
    },
  },
  {
    path: '/google-connection',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const requestedUserId =
        req.searchParams?.get('userId') ||
        (typeof req.query?.userId === 'string' ? req.query.userId : '') ||
        ''
      const targetUserId = requestedUserId.trim() || String(req.user.id)
      const isSelf = String(targetUserId) === String(req.user.id)

      if (!isSelf) {
        const canViewEmployees = await hasPermission(req, 'employees.view')
        if (!canViewEmployees) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
      }

      let targetUser: Record<string, unknown> | null = null
      try {
        targetUser = (await req.payload.findByID({
          collection: 'users',
          id: targetUserId,
          depth: 0,
          overrideAccess: true,
          req,
        })) as unknown as Record<string, unknown>
      } catch {
        return Response.json({ error: 'User not found' }, { status: 404 })
      }

      const canDisconnect = isSelf || (await hasPermission(req, 'employees.update'))

      return Response.json({
        ...formatGoogleConnectionStatus(targetUser),
        isSelf,
        canDisconnect,
      })
    },
  },
  {
    path: '/oauth/google/authorize',
    method: 'get',
    handler: async (req) => {
      const adminRoute = req.payload.config.routes?.admin || '/admin'
      const origin = resolveRequestOrigin(req)
      const isHttps = origin.startsWith('https://')

      const rawMode =
        req.searchParams?.get('mode') ||
        (typeof req.query?.mode === 'string' ? req.query.mode : 'login')
      const mode = rawMode === 'connect' ? 'connect' : rawMode === 'invite' ? 'invite' : 'login'
      const rawRedirect =
        req.searchParams?.get('redirect') ||
        (typeof req.query?.redirect === 'string' ? req.query.redirect : undefined)
      const rawInviteToken =
        req.searchParams?.get('inviteToken') ||
        (typeof req.query?.inviteToken === 'string' ? req.query.inviteToken : '')

      const fallbackRedirect = mode === 'connect' ? `${adminRoute}/account` : adminRoute
      const redirectTo = resolveSafeOAuthRedirect(rawRedirect, fallbackRedirect)

      const buildRedirectUrl = (path: string, params?: Record<string, string>) => {
        const url = new URL(path, origin)
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            url.searchParams.set(k, v)
          }
        }
        return url.toString()
      }

      const oauthConfig = getGoogleOAuthConfig()
      if (!oauthConfig) {
        const errTarget =
          mode === 'connect'
            ? `${adminRoute}/account`
            : mode === 'invite'
              ? '/invite'
              : `${adminRoute}/login`
        return Response.redirect(
          buildRedirectUrl(errTarget, {
            googleError: 'not_configured',
            ...(mode === 'invite' && rawInviteToken ? { token: rawInviteToken } : {}),
          }),
          302,
        )
      }

      let inviteHintEmail: string | undefined
      if (mode === 'invite') {
        if (!rawInviteToken) {
          return Response.redirect(
            buildRedirectUrl('/invite', { googleError: 'invalid_token' }),
            302,
          )
        }
        try {
          const inviteSummary = await verifyInvitationToken({
            payload: req.payload,
            req,
            rawToken: rawInviteToken,
          })
          inviteHintEmail = inviteSummary.email
        } catch (err) {
          const errCode = err instanceof InvitationError ? err.code : 'invalid_token'
          return Response.redirect(
            buildRedirectUrl('/invite', { token: rawInviteToken, googleError: errCode }),
            302,
          )
        }
      }

      if (mode === 'connect') {
        if (!req.user?.id) {
          return Response.redirect(
            buildRedirectUrl(`${adminRoute}/login`, {
              googleError: 'unauthorized',
              redirect: `${adminRoute}/account`,
            }),
            302,
          )
        }

        const currentUser = await req.payload.findByID({
          collection: 'users',
          id: req.user.id,
          depth: 0,
          overrideAccess: true,
          req,
        })

        if (!currentUser || currentUser.status !== 'active') {
          return Response.redirect(
            buildRedirectUrl(`${adminRoute}/account`, { googleError: 'account_inactive' }),
            302,
          )
        }
      }

      const state = crypto.randomBytes(32).toString('hex')
      const { codeVerifier, codeChallenge } = generatePkcePair()
      const redirectUri = resolveGoogleRedirectUri(req, oauthConfig)

      const signedState = signGoogleOAuthState(
        {
          state,
          codeVerifier,
          mode,
          redirectTo,
          redirectUri,
          userId: mode === 'connect' ? String(req.user!.id) : undefined,
          inviteToken: mode === 'invite' ? rawInviteToken : undefined,
        },
        req.payload.secret,
      )

      const authorizeUrl = buildGoogleAuthorizeUrl({
        clientId: oauthConfig.clientId,
        redirectUri,
        state,
        codeChallenge,
        loginHint:
          mode === 'connect' && req.user?.email
            ? String(req.user.email)
            : inviteHintEmail,
      })

      const headers = new Headers({
        Location: authorizeUrl,
      })
      headers.append('Set-Cookie', buildOAuthStateCookieHeader(signedState, isHttps))

      return new Response(null, { status: 302, headers })
    },
  },
  {
    path: '/oauth/google/callback',
    method: 'get',
    handler: async (req) => {
      const adminRoute = req.payload.config.routes?.admin || '/admin'
      const origin = resolveRequestOrigin(req)
      const isHttps = origin.startsWith('https://')
      const clearCookie = buildOAuthStateCookieHeader('', isHttps, 0)

      const redirectWithCookie = (path: string, params?: Record<string, string>, extraCookie?: string) => {
        const url = new URL(path, origin)
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            url.searchParams.set(k, v)
          }
        }
        const headers = new Headers({ Location: url.toString() })
        headers.append('Set-Cookie', clearCookie)
        if (extraCookie) {
          headers.append('Set-Cookie', extraCookie)
        }
        return new Response(null, { status: 302, headers })
      }

      const rawStateCookie = readOAuthStateCookie(req)
      const statePayload = verifyGoogleOAuthState(rawStateCookie, req.payload.secret)
      const errorFallback =
        statePayload?.mode === 'connect'
          ? `${adminRoute}/account`
          : statePayload?.mode === 'invite'
            ? '/invite'
            : `${adminRoute}/login`
      const inviteErrorParams: Record<string, string> =
        statePayload?.mode === 'invite' && statePayload.inviteToken
          ? { token: statePayload.inviteToken }
          : {}

      const oauthError =
        req.searchParams?.get('error') ||
        (typeof req.query?.error === 'string' ? req.query.error : '')
      if (oauthError) {
        return redirectWithCookie(errorFallback, { ...inviteErrorParams, googleError: 'oauth_denied' })
      }

      const code =
        req.searchParams?.get('code') ||
        (typeof req.query?.code === 'string' ? req.query.code : '')
      const returnedState =
        req.searchParams?.get('state') ||
        (typeof req.query?.state === 'string' ? req.query.state : '')

      if (!statePayload || !code || !returnedState || statePayload.state !== returnedState) {
        return redirectWithCookie(errorFallback, { ...inviteErrorParams, googleError: 'invalid_state' })
      }

      const oauthConfig = getGoogleOAuthConfig()
      if (!oauthConfig) {
        return redirectWithCookie(errorFallback, { ...inviteErrorParams, googleError: 'not_configured' })
      }

      try {
        const googleProfile = await exchangeCodeForGoogleProfile({
          code,
          codeVerifier: statePayload.codeVerifier,
          redirectUri: statePayload.redirectUri,
          config: oauthConfig,
        })

        if (statePayload.mode === 'connect') {
          if (!req.user?.id || !statePayload.userId || String(req.user.id) !== statePayload.userId) {
            return redirectWithCookie(`${adminRoute}/login`, {
              googleError: 'unauthorized',
              redirect: `${adminRoute}/account`,
            })
          }

          await connectGoogleAccountToUser({
            payload: req.payload,
            req,
            userId: req.user.id,
            googleProfile,
          })

          const safeTarget = resolveSafeOAuthRedirect(statePayload.redirectTo, `${adminRoute}/account`)
          return redirectWithCookie(safeTarget, { googleStatus: 'connected' })
        }

        if (statePayload.mode === 'invite') {
          if (!statePayload.inviteToken) {
            return redirectWithCookie('/invite', { googleError: 'invalid_token' })
          }

          const accepted = await acceptInvitation({
            payload: req.payload,
            req,
            rawToken: statePayload.inviteToken,
            mode: 'google',
            googleProfile,
          })

          const safeTarget = resolveSafeOAuthRedirect(statePayload.redirectTo, adminRoute)
          return redirectWithCookie(safeTarget, undefined, accepted.cookie)
        }

        const { cookie: sessionCookie } = await authenticateWithGoogleProfile({
          payload: req.payload,
          req,
          googleProfile,
        })

        const safeTarget = resolveSafeOAuthRedirect(statePayload.redirectTo, adminRoute)
        return redirectWithCookie(safeTarget, undefined, sessionCookie)
      } catch (err) {
        const codeValue =
          err instanceof GoogleAccountError || err instanceof InvitationError
            ? err.code
            : err instanceof Error && err.message.startsWith('google_')
              ? err.message
              : 'oauth_failed'
        return redirectWithCookie(errorFallback, { ...inviteErrorParams, googleError: codeValue })
      }
    },
  },
  {
    path: '/oauth/google/disconnect',
    method: 'delete',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const actor = await req.payload.findByID({
        collection: 'users',
        id: req.user.id,
        depth: 0,
        overrideAccess: true,
        req,
      })

      if (!actor || actor.status !== 'active') {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      let bodyUserId = ''
      try {
        if (typeof req.json === 'function') {
          const parsed = (await req.json()) as { userId?: string | number } | undefined
          if (parsed?.userId !== undefined && parsed?.userId !== null) {
            bodyUserId = String(parsed.userId)
          }
        }
      } catch {
        // Optional body
      }

      const requestedUserId =
        req.searchParams?.get('userId') ||
        (typeof req.query?.userId === 'string' ? req.query.userId : '') ||
        bodyUserId

      const targetUserId = requestedUserId.trim() || String(req.user.id)
      const isSelf = String(targetUserId) === String(req.user.id)

      if (!isSelf) {
        const canUpdateEmployees = await hasPermission(req, 'employees.update')
        if (!canUpdateEmployees) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
      }

      try {
        await disconnectGoogleAccountFromUser({
          payload: req.payload,
          req,
          targetUserId,
        })
      } catch (err) {
        if (err instanceof GoogleAccountError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }

      return Response.json({
        success: true,
        ...formatGoogleConnectionStatus(null),
      })
    },
  },
]

function extractTeamIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  return values
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)
}

/**
 * Dispatches in-app notifications to the user and team manager when user team memberships change.
 */
export async function dispatchUserTeamNotifications({
  doc,
  req,
  operation,
  previousDoc,
}: {
  doc: Record<string, unknown> & {
    id: string | number
    displayName?: string
    email?: string
  }
  req: PayloadRequest
  operation: 'create' | 'update'
  previousDoc?: Record<string, unknown>
}): Promise<void> {
  const currentTeamIds = extractTeamIds(doc.teams)
  const previousTeamIds =
    operation === 'update' && previousDoc ? extractTeamIds(previousDoc.teams) : []

  const prevSet = new Set(previousTeamIds.map(String))
  const currSet = new Set(currentTeamIds.map(String))

  const addedTeamIds = currentTeamIds.filter((id) => !prevSet.has(String(id)))
  const removedTeamIds =
    operation === 'update' ? previousTeamIds.filter((id) => !currSet.has(String(id))) : []

  const affectedIds = Array.from(new Set([...addedTeamIds, ...removedTeamIds]))
  if (affectedIds.length === 0) return

  const teamsResult = await req.payload.find({
    collection: 'teams',
    where: {
      id: {
        in: affectedIds,
      },
    },
    depth: 0,
    limit: affectedIds.length,
    overrideAccess: true,
    req,
  })

  const teamMap = new Map(teamsResult.docs.map((t) => [String(t.id), t]))
  const actorId = req.user?.id
  const userLabel = doc.displayName || doc.email || `User #${doc.id}`
  const notifications: CreateNotificationOptions[] = []

  for (const teamId of addedTeamIds) {
    const team = teamMap.get(String(teamId))
    if (!team) continue

    const teamLink = `/admin/collections/teams/${team.id}`
    notifications.push({
      recipientId: doc.id,
      recipientUser: doc,
      senderId: actorId,
      type: 'team_membership',
      title: `You were added to team: "${team.name}"`,
      message: `You are now a member of "${team.name}".`,
      link: teamLink,
      teamId: team.id,
    })

    const managerId = getRelationId(team.manager)
    if (managerId && String(managerId) !== String(doc.id)) {
      notifications.push({
        recipientId: managerId,
        senderId: actorId,
        type: 'team_membership',
        title: `${userLabel} joined team: "${team.name}"`,
        message: `${userLabel} was added to "${team.name}".`,
        link: teamLink,
        teamId: team.id,
      })
    }
  }

  for (const teamId of removedTeamIds) {
    const team = teamMap.get(String(teamId))
    if (!team) continue

    const teamLink = `/admin/collections/teams/${team.id}`
    notifications.push({
      recipientId: doc.id,
      recipientUser: doc,
      senderId: actorId,
      type: 'team_updated',
      title: `You were removed from team: "${team.name}"`,
      message: `Your membership in "${team.name}" was removed.`,
      link: teamLink,
      teamId: team.id,
    })

    const managerId = getRelationId(team.manager)
    if (managerId && String(managerId) !== String(doc.id)) {
      notifications.push({
        recipientId: managerId,
        senderId: actorId,
        type: 'team_updated',
        title: `${userLabel} was removed from team: "${team.name}"`,
        message: `${userLabel} is no longer a member of "${team.name}".`,
        link: teamLink,
        teamId: team.id,
      })
    }
  }

  if (notifications.length > 0) {
    await createBulkNotifications(req.payload, notifications, req)
  }
}

/**
 * Sends in-app and email notifications to all existing active members when a new active user joins.
 */
export async function dispatchNewJoineeNotifications({
  doc,
  req,
  operation,
}: {
  doc: Record<string, unknown> & {
    id: string | number
    displayName?: string | null
    email?: string | null
    status?: string | null
  }
  req: PayloadRequest
  operation: 'create' | 'update'
}): Promise<void> {
  if (operation !== 'create') return
  if (doc.status && doc.status !== 'active') return
  if (req.context?.skipNewJoineeNotifications) return

  const displayName = doc.displayName?.trim()
  const email = doc.email?.trim()
  const userLabel = displayName || email || `User #${doc.id}`
  const title = `New joinee: ${userLabel}`
  const message =
    displayName && email
      ? `${displayName} (${email}) has joined the workspace. Say hello and welcome them aboard!`
      : `${userLabel} has joined the workspace. Say hello and welcome them aboard!`
  const link = `/admin/collections/users/${doc.id}`

  const existingUsers: User[] = []
  let page = 1
  let hasNextPage = true

  while (hasNextPage) {
    const batch = await req.payload.find({
      collection: 'users',
      where: {
        and: [
          { status: { equals: 'active' } },
          { id: { not_equals: doc.id } },
        ],
      },
      depth: 0,
      limit: 200,
      page,
      sort: 'id',
      overrideAccess: true,
      req,
    })

    existingUsers.push(...batch.docs)
    hasNextPage = Boolean(batch.hasNextPage)
    page += 1
  }

  if (existingUsers.length === 0) return

  const notifications: CreateNotificationOptions[] = existingUsers.map((recipient) => ({
    recipientId: recipient.id,
    recipientUser: recipient,
    senderId: doc.id,
    type: 'new_joinee',
    title,
    message,
    link,
  }))

  await createBulkNotifications(req.payload, notifications, req)
}
