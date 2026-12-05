// @vitest-environment node
import { getPayload, Payload, PayloadRequest } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, afterAll, afterEach, expect, vi } from 'vitest'
import { Users } from '@/collections/users'
import { seedPermissions } from '@/seed/seedPermissions'
import {
  authenticateWithGoogleProfile,
  connectGoogleAccountToUser,
  disconnectGoogleAccountFromUser,
  generatePkcePair,
  GOOGLE_OAUTH_STATE_COOKIE,
  GoogleAccountError,
  signGoogleOAuthState,
  verifyGoogleOAuthState,
} from '@/services/googleOAuthService'

let payload: Payload

function findUserEndpoint(path: string, method: string) {
  const endpoints = Array.isArray(Users.endpoints) ? Users.endpoints : []
  const endpoint = endpoints.find(
    (e: any) => e.path === path && e.method?.toLowerCase() === method.toLowerCase(),
  )
  if (!endpoint) {
    throw new Error(`Endpoint ${method.toUpperCase()} ${path} not found on Users`)
  }
  return endpoint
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

describe('Google Account Connection & Sign-In', () => {
  let adminRoleId: string | number
  let devRoleId: string | number

  let adminUser: any
  let primaryUser: any
  let secondaryUser: any
  let inactiveUser: any

  const createdUserIds: Array<string | number> = []
  const origClientId = process.env.GOOGLE_CLIENT_ID
  const origClientSecret = process.env.GOOGLE_CLIENT_SECRET

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await seedPermissions(payload)

    const roles = await payload.find({
      collection: 'roles',
      where: {
        slug: {
          in: ['super-admin', 'developer'],
        },
      },
      overrideAccess: true,
      limit: 10,
    })

    adminRoleId = roles.docs.find((r) => r.slug === 'super-admin')!.id
    devRoleId = roles.docs.find((r) => r.slug === 'developer')!.id

    const suffix = Date.now()

    adminUser = await payload.create({
      collection: 'users',
      data: {
        email: `google-admin-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Google Test Admin',
        roles: [adminRoleId as any],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(adminUser.id)

    primaryUser = await payload.create({
      collection: 'users',
      data: {
        email: `google-primary-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Google Primary User',
        roles: [devRoleId as any],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(primaryUser.id)

    secondaryUser = await payload.create({
      collection: 'users',
      data: {
        email: `google-secondary-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Google Secondary User',
        roles: [devRoleId as any],
        status: 'active',
      },
      overrideAccess: true,
    })
    createdUserIds.push(secondaryUser.id)

    inactiveUser = await payload.create({
      collection: 'users',
      data: {
        email: `google-inactive-${suffix}@zoroflow.test`,
        password: 'Password123!',
        displayName: 'Google Inactive User',
        roles: [devRoleId as any],
        status: 'inactive',
      },
      overrideAccess: true,
    })
    createdUserIds.push(inactiveUser.id)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    process.env.GOOGLE_CLIENT_ID = origClientId
    process.env.GOOGLE_CLIENT_SECRET = origClientSecret
  })

  afterAll(async () => {
    for (const id of createdUserIds) {
      try {
        await payload.delete({
          collection: 'users',
          id,
          overrideAccess: true,
        })
      } catch {
        // Ignore cleanup failures
      }
    }
  })

  describe('OAuth state signing and PKCE', () => {
    it('signs and verifies OAuth state and rejects tampered or expired tokens', () => {
      const { codeVerifier, codeChallenge } = generatePkcePair()
      expect(codeVerifier.length).toBeGreaterThan(20)
      expect(codeChallenge.length).toBeGreaterThan(20)
      expect(codeChallenge).not.toBe(codeVerifier)

      const signed = signGoogleOAuthState(
        {
          state: 'abc123',
          codeVerifier,
          mode: 'connect',
          redirectTo: '/admin/account',
          redirectUri: 'http://127.0.0.1:3000/api/users/oauth/google/callback',
          userId: String(primaryUser.id),
        },
        payload.secret,
      )

      const verified = verifyGoogleOAuthState(signed, payload.secret)
      expect(verified).not.toBeNull()
      expect(verified?.state).toBe('abc123')
      expect(verified?.mode).toBe('connect')
      expect(verified?.userId).toBe(String(primaryUser.id))

      const tampered = `${signed}x`
      expect(verifyGoogleOAuthState(tampered, payload.secret)).toBeNull()

      const expired = signGoogleOAuthState(
        {
          state: 'expired-state',
          codeVerifier,
          mode: 'login',
          redirectTo: '/admin',
          redirectUri: 'http://127.0.0.1:3000/api/users/oauth/google/callback',
          exp: Math.floor(Date.now() / 1000) - 10,
        },
        payload.secret,
      )
      expect(verifyGoogleOAuthState(expired, payload.secret)).toBeNull()
    })
  })

  describe('Connecting, protecting, and disconnecting Google accounts', () => {
    it('prevents direct user profile updates from spoofing googleAccount fields', async () => {
      await payload.update({
        collection: 'users',
        id: primaryUser.id,
        user: primaryUser,
        overrideAccess: false,
        data: {
          displayName: 'Updated Display Name',
          googleAccount: {
            googleId: 'spoofed-google-id',
            email: 'attacker@gmail.com',
          },
        } as any,
      })

      const fetched = await payload.findByID({
        collection: 'users',
        id: primaryUser.id,
        depth: 0,
        overrideAccess: true,
      })

      expect(fetched.displayName).toBe('Updated Display Name')
      expect(fetched.googleAccount?.googleId ?? null).toBeNull()
      expect(fetched.googleAccount?.email ?? null).toBeNull()
    })

    it('connects a verified Google account to an active user and blocks duplicate linking', async () => {
      const req = {
        payload,
        user: primaryUser,
        headers: new Headers(),
      } as unknown as PayloadRequest

      const googleSub = `sub-primary-${Date.now()}`
      const linked = await connectGoogleAccountToUser({
        payload,
        req,
        userId: primaryUser.id,
        googleProfile: {
          sub: googleSub,
          email: 'personal.alias@gmail.com',
          emailVerified: true,
        },
      })

      expect(linked.email).toBe('personal.alias@gmail.com')

      const updatedUser = await payload.findByID({
        collection: 'users',
        id: primaryUser.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(updatedUser.googleAccount?.googleId).toBe(googleSub)
      expect(updatedUser.googleAccount?.email).toBe('personal.alias@gmail.com')

      // Reject linking the same Google account to a second user
      await expect(
        connectGoogleAccountToUser({
          payload,
          req: { payload, user: secondaryUser, headers: new Headers() } as unknown as PayloadRequest,
          userId: secondaryUser.id,
          googleProfile: {
            sub: googleSub,
            email: 'personal.alias@gmail.com',
            emailVerified: true,
          },
        }),
      ).rejects.toMatchObject({ code: 'already_linked', status: 409 })

      // Reject inactive user
      await expect(
        connectGoogleAccountToUser({
          payload,
          req: { payload, user: inactiveUser, headers: new Headers() } as unknown as PayloadRequest,
          userId: inactiveUser.id,
          googleProfile: {
            sub: `sub-inactive-${Date.now()}`,
            email: inactiveUser.email,
            emailVerified: true,
          },
        }),
      ).rejects.toMatchObject({ code: 'account_inactive', status: 403 })
    })

    it('enforces authorization on GET /google-connection and DELETE /oauth/google/disconnect', async () => {
      const getConn = findUserEndpoint('/google-connection', 'get')
      const disconnect = findUserEndpoint('/oauth/google/disconnect', 'delete')

      // Unauthenticated requests are rejected with 401
      const unauthRes = await getConn.handler({ payload, user: null, headers: new Headers() } as any)
      expect(unauthRes.status).toBe(401)

      const unauthDisconnect = await disconnect.handler({
        payload,
        user: null,
        headers: new Headers(),
      } as any)
      expect(unauthDisconnect.status).toBe(401)

      // Self can read own connection status (never exposes raw googleId)
      const selfRes = await getConn.handler({
        payload,
        user: primaryUser,
        headers: new Headers(),
        searchParams: new URLSearchParams(),
      } as any)
      expect(selfRes.status).toBe(200)
      const selfJson = await selfRes.json()
      expect(selfJson.connected).toBe(true)
      expect(selfJson.email).toBe('personal.alias@gmail.com')
      expect(selfJson.isSelf).toBe(true)
      expect(selfJson.googleId).toBeUndefined()

      // Non-admin cannot view or disconnect another user's Google connection
      const forbiddenView = await getConn.handler({
        payload,
        user: secondaryUser,
        headers: new Headers(),
        searchParams: new URLSearchParams({ userId: String(primaryUser.id) }),
      } as any)
      expect(forbiddenView.status).toBe(403)

      const forbiddenDisconnect = await disconnect.handler({
        payload,
        user: secondaryUser,
        headers: new Headers(),
        searchParams: new URLSearchParams({ userId: String(primaryUser.id) }),
      } as any)
      expect(forbiddenDisconnect.status).toBe(403)

      // Admin with employees.view can read another user's status
      const adminView = await getConn.handler({
        payload,
        user: adminUser,
        headers: new Headers(),
        searchParams: new URLSearchParams({ userId: String(primaryUser.id) }),
      } as any)
      expect(adminView.status).toBe(200)

      // Self can disconnect own Google account
      const selfDisconnect = await disconnect.handler({
        payload,
        user: primaryUser,
        headers: new Headers(),
        searchParams: new URLSearchParams(),
      } as any)
      expect(selfDisconnect.status).toBe(200)

      const afterDisconnect = await payload.findByID({
        collection: 'users',
        id: primaryUser.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(afterDisconnect.googleAccount?.googleId ?? null).toBeNull()
      expect(afterDisconnect.googleAccount?.email ?? null).toBeNull()
    })

    it('allows authorized admin to disconnect another user Google account', async () => {
      const sub = `sub-admin-disconnect-${Date.now()}`
      await connectGoogleAccountToUser({
        payload,
        req: { payload, user: secondaryUser, headers: new Headers() } as unknown as PayloadRequest,
        userId: secondaryUser.id,
        googleProfile: {
          sub,
          email: 'sec.google@gmail.com',
          emailVerified: true,
        },
      })

      const disconnect = findUserEndpoint('/oauth/google/disconnect', 'delete')
      const res = await disconnect.handler({
        payload,
        user: adminUser,
        headers: new Headers(),
        searchParams: new URLSearchParams({ userId: String(secondaryUser.id) }),
      } as any)
      expect(res.status).toBe(200)

      const after = await payload.findByID({
        collection: 'users',
        id: secondaryUser.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(after.googleAccount?.googleId ?? null).toBeNull()
    })
  })

  describe('Signing in with Google or Email & Password', () => {
    it('authenticates via linked googleId even with a different Google email and keeps password login working', async () => {
      const googleSub = `sub-signin-${Date.now()}`
      await connectGoogleAccountToUser({
        payload,
        req: { payload, user: primaryUser, headers: new Headers() } as unknown as PayloadRequest,
        userId: primaryUser.id,
        googleProfile: {
          sub: googleSub,
          email: 'different-google-mail@gmail.com',
          emailVerified: true,
        },
      })

      const authResult = await authenticateWithGoogleProfile({
        payload,
        req: { payload, headers: new Headers() } as unknown as PayloadRequest,
        googleProfile: {
          sub: googleSub,
          email: 'different-google-mail@gmail.com',
          emailVerified: true,
        },
      })

      expect(authResult.token).toBeTruthy()
      expect(authResult.cookie).toContain('payload-token=')

      // Verify issued JWT authenticates Payload requests
      const authCheck = await payload.auth({
        headers: new Headers({
          Authorization: `JWT ${authResult.token}`,
        }),
      })
      expect(authCheck.user?.id).toBe(primaryUser.id)

      // Verify email + password login still works as well
      const passwordLogin = await payload.login({
        collection: 'users',
        data: {
          email: primaryUser.email,
          password: 'Password123!',
        },
      })
      expect(passwordLogin.token).toBeTruthy()
      expect(passwordLogin.user?.id).toBe(primaryUser.id)

      // Clean up link
      await disconnectGoogleAccountFromUser({
        payload,
        req: { payload, user: primaryUser, headers: new Headers() } as unknown as PayloadRequest,
        targetUserId: primaryUser.id,
      })
    })

    it('supports verified email fallback when no Google account is linked yet, and rejects mismatch/inactive/unknown', async () => {
      // 1. Verified email fallback for user without a linked googleId
      const fallbackResult = await authenticateWithGoogleProfile({
        payload,
        req: { payload, headers: new Headers() } as unknown as PayloadRequest,
        googleProfile: {
          sub: `sub-unlinked-${Date.now()}`,
          email: secondaryUser.email,
          emailVerified: true,
        },
      })
      expect(fallbackResult.token).toBeTruthy()
      expect(fallbackResult.user.id).toBe(secondaryUser.id)

      // 2. Reject email fallback when user already linked a different Google ID
      const lockedSub = `sub-locked-${Date.now()}`
      await connectGoogleAccountToUser({
        payload,
        req: { payload, user: secondaryUser, headers: new Headers() } as unknown as PayloadRequest,
        userId: secondaryUser.id,
        googleProfile: {
          sub: lockedSub,
          email: 'bound-elsewhere@gmail.com',
          emailVerified: true,
        },
      })

      await expect(
        authenticateWithGoogleProfile({
          payload,
          req: { payload, headers: new Headers() } as unknown as PayloadRequest,
          googleProfile: {
            sub: 'different-sub-same-email',
            email: secondaryUser.email,
            emailVerified: true,
          },
        }),
      ).rejects.toBeInstanceOf(GoogleAccountError)

      // 3. Reject inactive user
      await expect(
        authenticateWithGoogleProfile({
          payload,
          req: { payload, headers: new Headers() } as unknown as PayloadRequest,
          googleProfile: {
            sub: 'sub-for-inactive',
            email: inactiveUser.email,
            emailVerified: true,
          },
        }),
      ).rejects.toMatchObject({ code: 'account_inactive', status: 403 })

      // 4. Reject unknown user
      await expect(
        authenticateWithGoogleProfile({
          payload,
          req: { payload, headers: new Headers() } as unknown as PayloadRequest,
          googleProfile: {
            sub: 'sub-unknown',
            email: 'stranger@gmail.com',
            emailVerified: true,
          },
        }),
      ).rejects.toMatchObject({ code: 'account_not_found', status: 401 })

      // Clean up
      await disconnectGoogleAccountFromUser({
        payload,
        req: { payload, user: secondaryUser, headers: new Headers() } as unknown as PayloadRequest,
        targetUserId: secondaryUser.id,
      })
    })
  })

  describe('OAuth HTTP Authorize & Callback endpoints', () => {
    it('completes OAuth authorize + callback for connect and login modes with mocked Google API', async () => {
      process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com'
      process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret'

      const authorize = findUserEndpoint('/oauth/google/authorize', 'get')
      const callback = findUserEndpoint('/oauth/google/callback', 'get')

      // Unauthenticated connect attempt redirects to login
      const unauthConnectRes = await authorize.handler({
        payload,
        user: null,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        searchParams: new URLSearchParams({ mode: 'connect' }),
      } as any)
      expect(unauthConnectRes.status).toBe(302)
      expect(unauthConnectRes.headers.get('location')).toContain('/admin/login')
      expect(unauthConnectRes.headers.get('location')).toContain('googleError=unauthorized')

      // Authenticated connect authorize redirects to Google and sets signed state cookie
      const connectAuthRes = await authorize.handler({
        payload,
        user: primaryUser,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        searchParams: new URLSearchParams({ mode: 'connect', redirect: '/admin/account' }),
      } as any)
      expect(connectAuthRes.status).toBe(302)
      const googleAuthUrl = new URL(connectAuthRes.headers.get('location')!)
      expect(googleAuthUrl.origin).toBe('https://accounts.google.com')
      const stateParam = googleAuthUrl.searchParams.get('state')!
      const stateCookie = extractCookieValue(
        connectAuthRes.headers.get('set-cookie'),
        GOOGLE_OAUTH_STATE_COOKIE,
      )
      expect(stateCookie).toBeTruthy()

      // Callback with mismatched state fails cleanly
      const badStateRes = await callback.handler({
        payload,
        user: primaryUser,
        headers: new Headers({
          host: '127.0.0.1:3000',
          cookie: `${GOOGLE_OAUTH_STATE_COOKIE}=${stateCookie}`,
        }),
        searchParams: new URLSearchParams({ code: 'auth-code', state: 'wrong-state' }),
      } as any)
      expect(badStateRes.status).toBe(302)
      expect(badStateRes.headers.get('location')).toContain('googleError=invalid_state')

      // Mock Google token & userinfo endpoints for valid callback
      const oauthSub = `sub-http-${Date.now()}`
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input)
        if (url.includes('oauth2.googleapis.com/token')) {
          return new Response(JSON.stringify({ access_token: 'mock-access-token' }), { status: 200 })
        }
        if (url.includes('openidconnect.googleapis.com/v1/userinfo')) {
          return new Response(
            JSON.stringify({
              sub: oauthSub,
              email: 'http-linked@gmail.com',
              email_verified: true,
              name: 'HTTP Linked User',
            }),
            { status: 200 },
          )
        }
        throw new Error(`Unexpected fetch URL: ${url}`)
      })

      // Callback for connect links Google account and redirects to /admin/account?googleStatus=connected
      const connectCbRes = await callback.handler({
        payload,
        user: primaryUser,
        headers: new Headers({
          host: '127.0.0.1:3000',
          cookie: `${GOOGLE_OAUTH_STATE_COOKIE}=${stateCookie}`,
        }),
        searchParams: new URLSearchParams({ code: 'valid-code', state: stateParam }),
      } as any)
      expect(connectCbRes.status).toBe(302)
      expect(connectCbRes.headers.get('location')).toContain('/admin/account')
      expect(connectCbRes.headers.get('location')).toContain('googleStatus=connected')

      // Now authorize + callback in login mode issues Payload session cookie
      const loginAuthRes = await authorize.handler({
        payload,
        user: null,
        headers: new Headers({ host: '127.0.0.1:3000' }),
        searchParams: new URLSearchParams({ mode: 'login', redirect: '/admin' }),
      } as any)
      expect(loginAuthRes.status).toBe(302)
      const loginUrl = new URL(loginAuthRes.headers.get('location')!)
      const loginState = loginUrl.searchParams.get('state')!
      const loginCookie = extractCookieValue(
        loginAuthRes.headers.get('set-cookie'),
        GOOGLE_OAUTH_STATE_COOKIE,
      )

      const loginCbRes = await callback.handler({
        payload,
        user: null,
        headers: new Headers({
          host: '127.0.0.1:3000',
          cookie: `${GOOGLE_OAUTH_STATE_COOKIE}=${loginCookie}`,
        }),
        searchParams: new URLSearchParams({ code: 'valid-login-code', state: loginState }),
      } as any)
      expect(loginCbRes.status).toBe(302)
      expect(loginCbRes.headers.get('location')).toBe('http://127.0.0.1:3000/admin')

      const setCookie = loginCbRes.headers.get('set-cookie') || ''
      expect(setCookie).toContain(`${payload.config.cookiePrefix}-token=`)
    })
  })
})
