import crypto from 'crypto'
import type { Payload, PayloadRequest, SanitizedCollectionConfig } from 'payload'
import { getFieldsToSign, jwtSign } from 'payload'
import {
  addSessionToUser,
  generatePayloadCookie,
  getSafeRedirect,
  parseCookies,
} from 'payload/shared'
import type { User } from '@/payload-types'
import { logAuditEvent } from '@/services/auditService'

export const GOOGLE_OAUTH_STATE_COOKIE = 'zf_google_oauth_state'
const STATE_TTL_SECONDS = 10 * 60 // 10 minutes
const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
const GOOGLE_USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo'

export type GoogleOAuthMode = 'login' | 'connect' | 'invite'

export interface GoogleOAuthConfig {
  clientId: string
  clientSecret: string
  configuredRedirectUri?: string
}

export interface GoogleUserProfile {
  sub: string
  email: string
  emailVerified: boolean
  name?: string
  givenName?: string
  familyName?: string
  picture?: string
}

export interface GoogleOAuthStatePayload {
  state: string
  codeVerifier: string
  mode: GoogleOAuthMode
  redirectTo: string
  redirectUri: string
  userId?: string
  inviteToken?: string
  exp: number
}

export interface GoogleConnectionStatus {
  configured: boolean
  connected: boolean
  email: string | null
  connectedAt: string | null
}

/**
 * Checks whether Google OAuth credentials are configured in the server environment.
 */
export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
}

/**
 * Returns Google OAuth configuration from environment variables or null when unconfigured.
 */
export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null

  const configuredRedirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || undefined
  return {
    clientId,
    clientSecret,
    configuredRedirectUri,
  }
}

/**
 * Resolves the base origin of the incoming request, falling back to `SITE_URL`.
 */
export function resolveRequestOrigin(req: PayloadRequest): string {
  const forwardedHost = req.headers?.get?.('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || req.headers?.get?.('host')?.trim()
  const forwardedProto = req.headers?.get?.('x-forwarded-proto')?.split(',')[0]?.trim()

  if (host) {
    const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
  }

  if (req.url) {
    try {
      return new URL(req.url).origin
    } catch {
      // fall through
    }
  }

  const siteUrl = process.env.SITE_URL?.trim()
  if (siteUrl) {
    return siteUrl.replace(/\/+$/, '')
  }

  return 'http://127.0.0.1:3000'
}

/**
 * Resolves the exact Google OAuth callback URL for the current request.
 */
export function resolveGoogleRedirectUri(req: PayloadRequest, config: GoogleOAuthConfig): string {
  if (config.configuredRedirectUri) {
    return config.configuredRedirectUri
  }

  const origin = resolveRequestOrigin(req)
  const apiRoute = req.payload?.config?.routes?.api || '/api'
  const normalizedApi = apiRoute.startsWith('/') ? apiRoute.replace(/\/+$/, '') : `/${apiRoute}`
  return `${origin}${normalizedApi}/users/oauth/google/callback`
}

function getSigningSecret(payloadSecret?: string): string {
  const secret = payloadSecret || process.env.PAYLOAD_SECRET
  if (!secret) {
    throw new Error('PAYLOAD_SECRET is required for OAuth state signing')
  }
  return secret
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input
  return buf.toString('base64url')
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8')
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url')
}

/**
 * Generates a PKCE code verifier and SHA-256 code challenge.
 */
export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url')
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')
  return { codeVerifier, codeChallenge }
}

/**
 * Signs an OAuth state payload for storage in an HttpOnly cookie.
 */
export function signGoogleOAuthState(
  payload: Omit<GoogleOAuthStatePayload, 'exp'> & { exp?: number },
  secret?: string,
): string {
  const fullPayload: GoogleOAuthStatePayload = {
    ...payload,
    exp: payload.exp ?? Math.floor(Date.now() / 1000) + STATE_TTL_SECONDS,
  }
  const encoded = base64UrlEncode(JSON.stringify(fullPayload))
  const signature = signPayload(encoded, getSigningSecret(secret))
  return `${encoded}.${signature}`
}

/**
 * Verifies a signed OAuth state cookie value using timing-safe HMAC comparison.
 */
export function verifyGoogleOAuthState(
  token: string | undefined | null,
  secret?: string,
): GoogleOAuthStatePayload | null {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encoded, providedSig] = parts
  if (!encoded || !providedSig) return null

  const expectedSig = signPayload(encoded, getSigningSecret(secret))
  const providedBuf = Buffer.from(providedSig, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')

  if (providedBuf.length !== expectedBuf.length) return null
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as GoogleOAuthStatePayload
    if (
      !parsed ||
      typeof parsed.state !== 'string' ||
      typeof parsed.codeVerifier !== 'string' ||
      (parsed.mode !== 'login' && parsed.mode !== 'connect' && parsed.mode !== 'invite') ||
      typeof parsed.redirectTo !== 'string' ||
      typeof parsed.redirectUri !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null
    }

    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null
    }

    return parsed
  } catch {
    return null
  }
}

/**
 * Formats the Set-Cookie header string for the temporary OAuth state cookie.
 */
export function buildOAuthStateCookieHeader(value: string, secure: boolean, maxAgeSeconds = STATE_TTL_SECONDS): string {
  const parts = [
    `${GOOGLE_OAUTH_STATE_COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ]
  if (secure) {
    parts.push('Secure')
  }
  return parts.join('; ')
}

/**
 * Extracts the OAuth state cookie value from a PayloadRequest.
 */
export function readOAuthStateCookie(req: PayloadRequest): string | undefined {
  const cookies = parseCookies(req.headers)
  return cookies.get(GOOGLE_OAUTH_STATE_COOKIE)
}

/**
 * Builds the Google OAuth 2.0 authorization URL.
 */
export function buildGoogleAuthorizeUrl({
  clientId,
  redirectUri,
  state,
  codeChallenge,
  loginHint,
}: {
  clientId: string
  redirectUri: string
  state: string
  codeChallenge: string
  loginHint?: string
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'openid email profile')
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('prompt', 'select_account')
  if (loginHint) {
    url.searchParams.set('login_hint', loginHint)
  }
  return url.toString()
}

/**
 * Exchanges an OAuth authorization code with Google and retrieves the verified user profile.
 */
export async function exchangeCodeForGoogleProfile({
  code,
  codeVerifier,
  redirectUri,
  config,
}: {
  code: string
  codeVerifier: string
  redirectUri: string
  config: GoogleOAuthConfig
}): Promise<GoogleUserProfile> {
  const tokenBody = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    code_verifier: codeVerifier,
  })

  const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: tokenBody.toString(),
  })

  if (!tokenRes.ok) {
    throw new Error('google_token_exchange_failed')
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string }
  if (!tokenJson.access_token) {
    throw new Error('google_missing_access_token')
  }

  const profileRes = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
    },
  })

  if (!profileRes.ok) {
    throw new Error('google_userinfo_failed')
  }

  const profile = (await profileRes.json()) as {
    sub?: string
    email?: string
    email_verified?: boolean
    name?: string
    given_name?: string
    family_name?: string
    picture?: string
  }

  if (!profile.sub || !profile.email || profile.email_verified !== true) {
    throw new Error('google_email_unverified')
  }

  return {
    sub: String(profile.sub),
    email: profile.email.trim().toLowerCase(),
    emailVerified: true,
    name: profile.name,
    givenName: profile.given_name,
    familyName: profile.family_name,
    picture: profile.picture,
  }
}

export class GoogleAccountError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

/**
 * Connects a verified Google profile to an existing active user account.
 * Rejects if the Google account is already linked to another user.
 */
export async function connectGoogleAccountToUser({
  payload,
  req,
  userId,
  googleProfile,
}: {
  payload: Payload
  req: PayloadRequest
  userId: string | number
  googleProfile: GoogleUserProfile
}): Promise<{ email: string; connectedAt: string }> {
  if (!googleProfile.emailVerified || !googleProfile.sub) {
    throw new GoogleAccountError('google_email_unverified', 'Google account email must be verified.', 400)
  }

  const targetUser = await payload.findByID({
    collection: 'users',
    id: userId,
    depth: 0,
    overrideAccess: true,
    req,
  })

  if (!targetUser) {
    throw new GoogleAccountError('account_not_found', 'User account not found.', 404)
  }

  if (targetUser.status !== 'active') {
    throw new GoogleAccountError('account_inactive', 'Only active user accounts can connect Google.', 403)
  }

  const existingLinked = await payload.find({
    collection: 'users',
    where: {
      'googleAccount.googleId': {
        equals: googleProfile.sub,
      },
    },
    depth: 0,
    limit: 2,
    overrideAccess: true,
    req,
  })

  const conflict = existingLinked.docs.find((doc) => String(doc.id) !== String(userId))
  if (conflict) {
    throw new GoogleAccountError(
      'already_linked',
      'This Google account is already connected to another user.',
      409,
    )
  }

  const connectedAt = new Date().toISOString()

  await payload.update({
    collection: 'users',
    id: userId,
    data: {
      googleAccount: {
        googleId: googleProfile.sub,
        email: googleProfile.email,
        connectedAt,
      },
    } as Record<string, unknown>,
    context: {
      allowGoogleAccountMutation: true,
    },
    overrideAccess: true,
    req,
  })

  void logAuditEvent({
    req,
    userId,
    action: 'users.google_connected',
    module: 'users',
    resourceId: String(userId),
    details: {
      googleEmail: googleProfile.email,
      connectedAt,
    },
  })

  return {
    email: googleProfile.email,
    connectedAt,
  }
}

/**
 * Disconnects any linked Google account from the target user account.
 */
export async function disconnectGoogleAccountFromUser({
  payload,
  req,
  targetUserId,
}: {
  payload: Payload
  req: PayloadRequest
  targetUserId: string | number
}): Promise<void> {
  const existingUser = await payload.findByID({
    collection: 'users',
    id: targetUserId,
    depth: 0,
    overrideAccess: true,
    req,
  })

  if (!existingUser) {
    throw new GoogleAccountError('account_not_found', 'User account not found.', 404)
  }

  const previousEmail = (existingUser as { googleAccount?: { email?: string | null } }).googleAccount?.email ?? null

  await payload.update({
    collection: 'users',
    id: targetUserId,
    data: {
      googleAccount: {
        googleId: null,
        email: null,
        connectedAt: null,
      },
    } as Record<string, unknown>,
    context: {
      allowGoogleAccountMutation: true,
    },
    overrideAccess: true,
    req,
  })

  void logAuditEvent({
    req,
    userId: req.user?.id ?? targetUserId,
    action: 'users.google_disconnected',
    module: 'users',
    resourceId: String(targetUserId),
    details: {
      previousGoogleEmail: previousEmail,
    },
  })
}

/**
 * Authenticates an existing active user via a verified Google profile and returns a Payload session cookie + token.
 */
export async function authenticateWithGoogleProfile({
  payload,
  req,
  googleProfile,
}: {
  payload: Payload
  req: PayloadRequest
  googleProfile: GoogleUserProfile
}): Promise<{ cookie: string; token: string; user: Record<string, unknown> }> {
  if (!googleProfile.emailVerified || !googleProfile.sub) {
    throw new GoogleAccountError('google_email_unverified', 'Google account email must be verified.', 401)
  }

  const collectionConfig = payload.collections?.users?.config as SanitizedCollectionConfig | undefined
  if (!collectionConfig?.auth) {
    throw new Error('Users collection auth configuration not found')
  }

  // 1. Prefer explicit Google ID link
  const byGoogleId = await payload.find({
    collection: 'users',
    where: {
      'googleAccount.googleId': {
        equals: googleProfile.sub,
      },
    },
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
  })

  let matchedUserDoc: User | undefined = byGoogleId.docs[0]

  // 2. Fall back to matching verified email only if that user has not already bound a different Google ID
  if (!matchedUserDoc) {
    const byEmail = await payload.find({
      collection: 'users',
      where: {
        email: {
          equals: googleProfile.email,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
    })

    const emailCandidate = byEmail.docs[0]

    if (emailCandidate) {
      const existingGoogleId = emailCandidate.googleAccount?.googleId
      if (existingGoogleId && existingGoogleId !== googleProfile.sub) {
        throw new GoogleAccountError(
          'google_account_mismatch',
          'This user is linked to a different Google account.',
          403,
        )
      }
      matchedUserDoc = emailCandidate
    }
  }

  if (!matchedUserDoc?.id) {
    throw new GoogleAccountError(
      'account_not_found',
      'No ZoroFlow account is associated with this Google account.',
      401,
    )
  }

  if (matchedUserDoc.status !== 'active') {
    throw new GoogleAccountError(
      'account_inactive',
      'Your account is inactive or suspended. Contact an administrator.',
      403,
    )
  }

  if (matchedUserDoc.lockUntil) {
    const lockUntilDate = new Date(String(matchedUserDoc.lockUntil))
    if (!Number.isNaN(lockUntilDate.getTime()) && lockUntilDate > new Date()) {
      throw new GoogleAccountError('account_locked', 'Your account is temporarily locked.', 423)
    }
  }

  // Fetch raw DB record for Payload session insertion
  let dbUser = (await payload.db.findOne({
    collection: 'users',
    req,
    where: {
      id: {
        equals: matchedUserDoc.id as string | number,
      },
    },
  })) as Record<string, unknown> | null

  if (!dbUser) {
    throw new GoogleAccountError('account_not_found', 'User account not found.', 401)
  }

  const fieldsToSignArgs: {
    collectionConfig: SanitizedCollectionConfig
    email: string
    sid?: string
    user: Record<string, unknown>
  } = {
    collectionConfig,
    email: String(dbUser.email || googleProfile.email),
    user: dbUser,
  }

  const { sid } = await addSessionToUser({
    collectionConfig,
    payload,
    req,
    user: dbUser as unknown as Parameters<typeof addSessionToUser>[0]['user'],
  })

  if (sid) {
    fieldsToSignArgs.sid = sid
  }

  // Run collection beforeLogin hooks if configured
  if (collectionConfig.hooks?.beforeLogin?.length) {
    for (const hook of collectionConfig.hooks.beforeLogin) {
      dbUser =
        ((await hook({
          collection: collectionConfig,
          context: req.context,
          req,
          user: dbUser as never,
        })) as Record<string, unknown> | undefined) || dbUser
    }
  }

  const fieldsToSign = getFieldsToSign(
    fieldsToSignArgs as unknown as Parameters<typeof getFieldsToSign>[0],
  )
  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: collectionConfig.auth.tokenExpiration,
  })

  req.user = dbUser as never

  // Run collection afterLogin hooks if configured
  if (collectionConfig.hooks?.afterLogin?.length) {
    for (const hook of collectionConfig.hooks.afterLogin) {
      dbUser =
        ((await hook({
          collection: collectionConfig,
          context: req.context,
          req,
          token,
          user: dbUser as never,
        })) as Record<string, unknown> | undefined) || dbUser
    }
  }

  const cookie = generatePayloadCookie({
    collectionAuthConfig: collectionConfig.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  })

  void logAuditEvent({
    req,
    userId: dbUser.id as string | number,
    action: 'users.google_login',
    module: 'users',
    resourceId: String(dbUser.id),
    details: {
      email: dbUser.email,
      googleEmail: googleProfile.email,
    },
  })

  return {
    cookie,
    token,
    user: dbUser,
  }
}

/**
 * Returns the safe Google connection summary for a user document.
 */
export function formatGoogleConnectionStatus(
  userDoc: Record<string, unknown> | null | undefined,
): GoogleConnectionStatus {
  const googleAccount = (userDoc?.googleAccount || null) as {
    googleId?: string | null
    email?: string | null
    connectedAt?: string | null
  } | null

  const connected = Boolean(googleAccount?.googleId)
  return {
    configured: isGoogleOAuthConfigured(),
    connected,
    email: connected ? googleAccount?.email || null : null,
    connectedAt: connected ? googleAccount?.connectedAt || null : null,
  }
}

/**
 * Resolves a safe redirect target within the app, falling back to the given route.
 */
export function resolveSafeOAuthRedirect(redirectTo: string | null | undefined, fallback: string): string {
  return getSafeRedirect({
    fallbackTo: fallback,
    redirectTo: redirectTo || fallback,
  })
}
