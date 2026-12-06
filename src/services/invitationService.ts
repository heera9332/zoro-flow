import crypto from 'crypto'
import type { Payload, PayloadRequest, RequiredDataFromCollectionSlug, SanitizedCollectionConfig } from 'payload'
import {
  commitTransaction,
  getFieldsToSign,
  initTransaction,
  jwtSign,
  killTransaction,
} from 'payload'
import { addSessionToUser, generatePayloadCookie } from 'payload/shared'
import { getRelationId, hasPermission } from '@/access/rbac'
import type { Invitation, User } from '@/payload-types'
import { logAuditEvent } from '@/services/auditService'
import type { GoogleUserProfile } from '@/services/googleOAuthService'

const DEFAULT_EXPIRY_DAYS = 7
const MIN_EXPIRY_DAYS = 1
const MAX_EXPIRY_DAYS = 30

export type EmailDeliveryStatus = 'sent' | 'failed' | 'not_configured'

export class InvitationError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function normalizeInviteEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

export function resolveInviteOrigin(req?: PayloadRequest): string {
  const forwardedHost = req?.headers?.get?.('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || req?.headers?.get?.('host')?.trim()
  const forwardedProto = req?.headers?.get?.('x-forwarded-proto')?.split(',')[0]?.trim()

  if (host) {
    const proto =
      forwardedProto ||
      (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
  }

  if (req?.url) {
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

export function buildInviteUrl(rawToken: string, req?: PayloadRequest): string {
  const origin = resolveInviteOrigin(req)
  const url = new URL('/invite', origin)
  url.searchParams.set('token', rawToken)
  return url.toString()
}

export function computeExpiryDate(days = DEFAULT_EXPIRY_DAYS): string {
  const clamped = Math.min(Math.max(Number(days) || DEFAULT_EXPIRY_DAYS, MIN_EXPIRY_DAYS), MAX_EXPIRY_DAYS)
  const date = new Date(Date.now() + clamped * 24 * 60 * 60 * 1000)
  return date.toISOString()
}

function extractIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  const seen = new Set<string>()
  const result: Array<string | number> = []
  for (const val of values) {
    const id = getRelationId(val)
    if (id !== undefined && id !== null) {
      const key = String(id)
      if (!seen.has(key)) {
        seen.add(key)
        result.push(id)
      }
    }
  }
  return result
}

function sanitizeInvitationDoc(doc: Invitation): Invitation {
  const clean = { ...doc } as Invitation & { tokenHash?: string | null }
  delete clean.tokenHash
  return clean
}

export async function canManageInvitations(
  req: PayloadRequest,
  action: 'view' | 'create' | 'update' | 'delete',
): Promise<boolean> {
  if (!req.user?.id) return false

  if (await hasPermission(req, `invitations.${action}`)) {
    return true
  }

  const employeeAction = action === 'view' ? 'create' : action
  const hasEmployeePerm = await hasPermission(req, `employees.${employeeAction}`)
  const canManageRoles = await hasPermission(req, 'roles.manage_permissions')
  return hasEmployeePerm && canManageRoles
}

export interface ValidatedInviteTargets {
  email: string
  roleIds: Array<string | number>
  teamIds: Array<string | number>
  projectIds: Array<string | number>
}

/**
 * Validates invitation target fields (email, roles, optional teams, optional projects) and guards against role escalation.
 */
export async function validateInvitationTargets({
  payload,
  req,
  email,
  roles,
  teams,
  projects,
  excludeInvitationId,
}: {
  payload: Payload
  req: PayloadRequest
  email: unknown
  roles: unknown
  teams?: unknown
  projects?: unknown
  excludeInvitationId?: string | number
}): Promise<ValidatedInviteTargets> {
  if (typeof email !== 'string' || !email.trim()) {
    throw new InvitationError('invalid_email', 'A valid email address is required.', 400)
  }

  const normalizedEmail = normalizeInviteEmail(email)
  if (!isValidEmailFormat(normalizedEmail)) {
    throw new InvitationError('invalid_email', 'Please enter a valid email address.', 400)
  }

  const roleIds = extractIds(roles)
  if (roleIds.length === 0) {
    throw new InvitationError('role_required', 'At least one role must be specified for the invitation.', 400)
  }

  const roleRecords = await payload.find({
    collection: 'roles',
    where: {
      id: {
        in: roleIds,
      },
    },
    depth: 0,
    limit: roleIds.length,
    overrideAccess: true,
    req,
  })

  if (roleRecords.docs.length !== roleIds.length) {
    throw new InvitationError('invalid_roles', 'One or more specified roles do not exist.', 400)
  }

  const inactiveRole = roleRecords.docs.find((r) => r.status !== 'active')
  if (inactiveRole) {
    throw new InvitationError(
      'inactive_role',
      `Role "${inactiveRole.name}" is inactive and cannot be assigned.`,
      400,
    )
  }

  const includesSystemRole = roleRecords.docs.some((r) => Boolean(r.isSystem))
  if (includesSystemRole && req.user) {
    const canManageRoles = await hasPermission(req, 'roles.manage_permissions')
    if (!canManageRoles) {
      throw new InvitationError(
        'forbidden_system_role',
        'You do not have permission to invite users with system roles.',
        403,
      )
    }
  }

  const teamIds = extractIds(teams)
  if (teamIds.length > 0) {
    const teamRecords = await payload.find({
      collection: 'teams',
      where: {
        id: {
          in: teamIds,
        },
      },
      depth: 0,
      limit: teamIds.length,
      overrideAccess: true,
      req,
    })

    if (teamRecords.docs.length !== teamIds.length) {
      throw new InvitationError('invalid_teams', 'One or more specified teams do not exist.', 400)
    }

    const inactiveTeam = teamRecords.docs.find((t) => t.status !== 'active')
    if (inactiveTeam) {
      throw new InvitationError(
        'inactive_team',
        `Team "${inactiveTeam.name}" is inactive and cannot be assigned.`,
        400,
      )
    }
  }

  const projectIds = extractIds(projects)
  if (projectIds.length > 0) {
    const projectRecords = await payload.find({
      collection: 'projects',
      where: {
        id: {
          in: projectIds,
        },
      },
      depth: 0,
      limit: projectIds.length,
      overrideAccess: true,
      req,
    })

    if (projectRecords.docs.length !== projectIds.length) {
      throw new InvitationError('invalid_projects', 'One or more specified projects do not exist.', 400)
    }

    const archivedProject = projectRecords.docs.find((p) => p.status === 'archived')
    if (archivedProject) {
      throw new InvitationError(
        'archived_project',
        `Project "${archivedProject.title}" is archived and cannot accept new members.`,
        400,
      )
    }
  }

  const existingPending = await payload.find({
    collection: 'invitations',
    where: {
      and: [
        { email: { equals: normalizedEmail } },
        { status: { equals: 'pending' } },
        ...(excludeInvitationId !== undefined
          ? [{ id: { not_equals: excludeInvitationId } }]
          : []),
      ],
    },
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
  })

  if (existingPending.docs.length > 0) {
    throw new InvitationError(
      'duplicate_pending_invite',
      `A pending invitation already exists for ${normalizedEmail}. Resend or revoke it instead.`,
      409,
    )
  }

  return {
    email: normalizedEmail,
    roleIds,
    teamIds,
    projectIds,
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Safely sends the invitation email when an email adapter is configured.
 * Never throws so invitation creation remains reliable in environments without live SMTP.
 */
export async function sendInvitationEmail({
  payload,
  toEmail,
  inviteUrl,
  inviterName,
  roleNames,
  teamNames,
  projectNames,
  customMessage,
  expiresAt,
}: {
  payload: Payload
  toEmail: string
  inviteUrl: string
  inviterName: string
  roleNames: string[]
  teamNames: string[]
  projectNames: string[]
  customMessage?: string | null
  expiresAt: string
}): Promise<{ status: EmailDeliveryStatus; error?: string }> {
  if (!payload.email) {
    return { status: 'not_configured' }
  }

  const safeInviter = escapeHtml(inviterName)
  const safeRoles = escapeHtml(roleNames.join(', '))
  const safeUrl = escapeHtml(inviteUrl)
  const expiryLabel = new Date(expiresAt).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

  const detailsLines: string[] = [`<li><strong>Role(s):</strong> ${safeRoles}</li>`]
  if (teamNames.length > 0) {
    detailsLines.push(`<li><strong>Team(s):</strong> ${escapeHtml(teamNames.join(', '))}</li>`)
  }
  if (projectNames.length > 0) {
    detailsLines.push(`<li><strong>Project(s):</strong> ${escapeHtml(projectNames.join(', '))}</li>`)
  }

  const customBlock = customMessage?.trim()
    ? `<p style="margin:16px 0;padding:12px;background:#f4f4f5;border-radius:6px;">${escapeHtml(customMessage.trim())}</p>`
    : ''

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#18181b;line-height:1.5;">
      <h2 style="margin-bottom:12px;">You are invited to join ZoroFlow</h2>
      <p>${safeInviter} has invited you to join the ZoroFlow workspace.</p>
      <ul>${detailsLines.join('')}</ul>
      ${customBlock}
      <p style="margin:24px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#18181b;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">
          Accept Invitation
        </a>
      </p>
      <p style="font-size:13px;color:#52525b;">Or open this link in your browser: <br /><a href="${safeUrl}">${safeUrl}</a></p>
      <p style="font-size:12px;color:#71717a;">This invitation expires on ${escapeHtml(expiryLabel)}.</p>
    </div>
  `

  try {
    await payload.sendEmail({
      to: toEmail,
      subject: `You're invited to join ZoroFlow`,
      html,
    })
    return { status: 'sent' }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Email send failed'
    payload.logger?.warn?.(`Failed to send invitation email to ${toEmail}: ${message}`)
    return { status: 'failed', error: message }
  }
}

async function resolveInviteRelationLabels(
  payload: Payload,
  req: PayloadRequest | undefined,
  roleIds: Array<string | number>,
  teamIds: Array<string | number>,
  projectIds: Array<string | number>,
): Promise<{ roleNames: string[]; teamNames: string[]; projectNames: string[] }> {
  const [rolesRes, teamsRes, projectsRes] = await Promise.all([
    roleIds.length
      ? payload.find({
          collection: 'roles',
          where: { id: { in: roleIds } },
          depth: 0,
          limit: roleIds.length,
          overrideAccess: true,
          req,
        })
      : Promise.resolve({ docs: [] }),
    teamIds.length
      ? payload.find({
          collection: 'teams',
          where: { id: { in: teamIds } },
          depth: 0,
          limit: teamIds.length,
          overrideAccess: true,
          req,
        })
      : Promise.resolve({ docs: [] }),
    projectIds.length
      ? payload.find({
          collection: 'projects',
          where: { id: { in: projectIds } },
          depth: 0,
          limit: projectIds.length,
          overrideAccess: true,
          req,
        })
      : Promise.resolve({ docs: [] }),
  ])

  return {
    roleNames: rolesRes.docs.map((r) => r.name),
    teamNames: teamsRes.docs.map((t) => t.name),
    projectNames: projectsRes.docs.map((p) => p.title),
  }
}

/**
 * Creates an invitation, hashes the single-use token, sends the invitation email, and records an audit event.
 */
export async function createInvitation({
  payload,
  req,
  input,
}: {
  payload: Payload
  req: PayloadRequest
  input: {
    email: unknown
    displayName?: unknown
    roles: unknown
    teams?: unknown
    projects?: unknown
    message?: unknown
    expiresInDays?: unknown
  }
}): Promise<{
  doc: Invitation
  inviteUrl: string
  emailDeliveryStatus: EmailDeliveryStatus
}> {
  const allowed = await canManageInvitations(req, 'create')
  if (!allowed || !req.user?.id) {
    throw new InvitationError('forbidden', 'You do not have permission to create invitations.', 403)
  }

  const validated = await validateInvitationTargets({
    payload,
    req,
    email: input.email,
    roles: input.roles,
    teams: input.teams,
    projects: input.projects,
  })

  const rawToken = generateInviteToken()
  const tokenHash = hashInviteToken(rawToken)
  const expiresAt = computeExpiryDate(
    typeof input.expiresInDays === 'number' ? input.expiresInDays : Number(input.expiresInDays),
  )
  const displayName = typeof input.displayName === 'string' ? input.displayName.trim() : undefined
  const message = typeof input.message === 'string' ? input.message.trim() : undefined

  const created = (await payload.create({
    collection: 'invitations',
    data: {
      email: validated.email,
      displayName: displayName || undefined,
      roles: validated.roleIds as number[],
      teams: validated.teamIds.length ? (validated.teamIds as number[]) : undefined,
      projects: validated.projectIds.length ? (validated.projectIds as number[]) : undefined,
      message: message || undefined,
      status: 'pending',
      invitedBy: req.user.id as number,
      expiresAt,
      tokenHash,
      emailDeliveryStatus: 'not_configured',
    },
    context: {
      allowInvitationInternalMutation: true,
      skipAutoInviteEmail: true,
    },
    overrideAccess: true,
    req,
  })) as Invitation

  const inviteUrl = buildInviteUrl(rawToken, req)
  const labels = await resolveInviteRelationLabels(
    payload,
    req,
    validated.roleIds,
    validated.teamIds,
    validated.projectIds,
  )

  const inviterName =
    (req.user as { displayName?: string | null; email?: string }).displayName ||
    (req.user as { email?: string }).email ||
    'An administrator'

  const emailRes = await sendInvitationEmail({
    payload,
    toEmail: validated.email,
    inviteUrl,
    inviterName,
    roleNames: labels.roleNames,
    teamNames: labels.teamNames,
    projectNames: labels.projectNames,
    customMessage: message,
    expiresAt,
  })

  const finalDoc = (await payload.update({
    collection: 'invitations',
    id: created.id,
    data: {
      emailDeliveryStatus: emailRes.status,
      lastSentAt: new Date().toISOString(),
    },
    context: {
      allowInvitationInternalMutation: true,
      skipInviteValidation: true,
      skipAutoInviteEmail: true,
    },
    overrideAccess: true,
    req,
  })) as Invitation

  void logAuditEvent({
    req,
    userId: req.user.id,
    action: 'invitations.create',
    module: 'invitations',
    resourceId: String(created.id),
    details: {
      email: validated.email,
      roleIds: validated.roleIds,
      teamIds: validated.teamIds,
      projectIds: validated.projectIds,
      emailDeliveryStatus: emailRes.status,
    },
  })

  return {
    doc: sanitizeInvitationDoc(finalDoc),
    inviteUrl,
    emailDeliveryStatus: emailRes.status,
  }
}

/**
 * Rotates the invitation token, extends expiry, resends email, and returns the fresh one-time invite URL.
 */
export async function resendInvitation({
  payload,
  req,
  invitationId,
}: {
  payload: Payload
  req: PayloadRequest
  invitationId: string | number
}): Promise<{
  doc: Invitation
  inviteUrl: string
  emailDeliveryStatus: EmailDeliveryStatus
}> {
  const allowed = await canManageInvitations(req, 'update')
  if (!allowed || !req.user?.id) {
    throw new InvitationError('forbidden', 'You do not have permission to resend invitations.', 403)
  }

  let existing: Invitation | null = null
  try {
    existing = (await payload.findByID({
      collection: 'invitations',
      id: invitationId,
      depth: 0,
      overrideAccess: true,
      req,
    })) as Invitation
  } catch {
    existing = null
  }

  if (!existing) {
    throw new InvitationError('not_found', 'Invitation not found.', 404)
  }

  if (existing.status === 'accepted') {
    throw new InvitationError('already_accepted', 'Accepted invitations cannot be resent.', 409)
  }

  if (existing.status === 'revoked') {
    throw new InvitationError('revoked', 'Revoked invitations cannot be resent.', 409)
  }

  const rawToken = generateInviteToken()
  const tokenHash = hashInviteToken(rawToken)
  const expiresAt = computeExpiryDate(DEFAULT_EXPIRY_DAYS)
  const inviteUrl = buildInviteUrl(rawToken, req)

  const roleIds = extractIds(existing.roles)
  const teamIds = extractIds(existing.teams)
  const projectIds = extractIds(existing.projects)
  const labels = await resolveInviteRelationLabels(payload, req, roleIds, teamIds, projectIds)

  const inviterName =
    (req.user as { displayName?: string | null; email?: string }).displayName ||
    (req.user as { email?: string }).email ||
    'An administrator'

  const emailRes = await sendInvitationEmail({
    payload,
    toEmail: existing.email,
    inviteUrl,
    inviterName,
    roleNames: labels.roleNames,
    teamNames: labels.teamNames,
    projectNames: labels.projectNames,
    customMessage: existing.message,
    expiresAt,
  })

  const updated = (await payload.update({
    collection: 'invitations',
    id: existing.id,
    data: {
      status: 'pending',
      tokenHash,
      expiresAt,
      emailDeliveryStatus: emailRes.status,
      lastSentAt: new Date().toISOString(),
    },
    context: {
      allowInvitationInternalMutation: true,
      skipInviteValidation: true,
      skipAutoInviteEmail: true,
    },
    overrideAccess: true,
    req,
  })) as Invitation

  void logAuditEvent({
    req,
    userId: req.user.id,
    action: 'invitations.resend',
    module: 'invitations',
    resourceId: String(existing.id),
    details: {
      email: existing.email,
      emailDeliveryStatus: emailRes.status,
    },
  })

  return {
    doc: sanitizeInvitationDoc(updated),
    inviteUrl,
    emailDeliveryStatus: emailRes.status,
  }
}

/**
 * Revokes a pending invitation and clears its token hash so it can no longer be accepted.
 */
export async function revokeInvitation({
  payload,
  req,
  invitationId,
}: {
  payload: Payload
  req: PayloadRequest
  invitationId: string | number
}): Promise<Invitation> {
  const allowed = await canManageInvitations(req, 'update')
  if (!allowed || !req.user?.id) {
    throw new InvitationError('forbidden', 'You do not have permission to revoke invitations.', 403)
  }

  let existing: Invitation | null = null
  try {
    existing = (await payload.findByID({
      collection: 'invitations',
      id: invitationId,
      depth: 0,
      overrideAccess: true,
      req,
    })) as Invitation
  } catch {
    existing = null
  }

  if (!existing) {
    throw new InvitationError('not_found', 'Invitation not found.', 404)
  }

  if (existing.status === 'accepted') {
    throw new InvitationError('already_accepted', 'Accepted invitations cannot be revoked.', 409)
  }

  const updated = (await payload.update({
    collection: 'invitations',
    id: existing.id,
    data: {
      status: 'revoked',
      tokenHash: null,
    },
    context: {
      allowInvitationInternalMutation: true,
      skipInviteValidation: true,
      skipAutoInviteEmail: true,
    },
    overrideAccess: true,
    req,
  })) as Invitation

  void logAuditEvent({
    req,
    userId: req.user.id,
    action: 'invitations.revoke',
    module: 'invitations',
    resourceId: String(existing.id),
    details: {
      email: existing.email,
    },
  })

  return sanitizeInvitationDoc(updated)
}

async function findInvitationByRawToken(
  payload: Payload,
  rawToken: string,
  req?: PayloadRequest,
): Promise<Invitation> {
  const cleanToken = rawToken.trim()
  if (!cleanToken || cleanToken.length < 32) {
    throw new InvitationError('invalid_token', 'Invalid invitation link.', 400)
  }

  const tokenHash = hashInviteToken(cleanToken)
  const found = await payload.find({
    collection: 'invitations',
    where: {
      tokenHash: {
        equals: tokenHash,
      },
    },
    depth: 1,
    limit: 1,
    overrideAccess: true,
    req,
  })

  const invite = found.docs[0] as Invitation | undefined
  if (!invite) {
    throw new InvitationError('invalid_token', 'This invitation link is invalid or has already been used.', 404)
  }

  if (invite.status === 'revoked') {
    throw new InvitationError('revoked', 'This invitation has been revoked by an administrator.', 410)
  }

  if (invite.status === 'accepted') {
    throw new InvitationError('already_accepted', 'This invitation has already been accepted.', 409)
  }

  const expiresTime = new Date(invite.expiresAt).getTime()
  if (invite.status === 'expired' || Number.isNaN(expiresTime) || expiresTime <= Date.now()) {
    if (invite.status === 'pending') {
      await payload.update({
        collection: 'invitations',
        id: invite.id,
        data: { status: 'expired' },
        context: {
          allowInvitationInternalMutation: true,
          skipInviteValidation: true,
          skipAutoInviteEmail: true,
        },
        overrideAccess: true,
        req,
      })
    }
    throw new InvitationError('expired', 'This invitation link has expired. Ask an administrator to resend it.', 410)
  }

  return invite
}

export interface VerifiedInvitationSummary {
  id: string | number
  email: string
  displayName: string | null
  roles: string[]
  teams: string[]
  projects: string[]
  message: string | null
  inviterName: string | null
  expiresAt: string
  existingUser: boolean
  matchesAuthenticatedUser: boolean
}

/**
 * Validates an invitation token and returns non-sensitive onboarding details for the invite landing page.
 */
export async function verifyInvitationToken({
  payload,
  req,
  rawToken,
}: {
  payload: Payload
  req?: PayloadRequest
  rawToken: string
}): Promise<VerifiedInvitationSummary> {
  const invite = await findInvitationByRawToken(payload, rawToken, req)

  const roleIds = extractIds(invite.roles)
  const teamIds = extractIds(invite.teams)
  const projectIds = extractIds(invite.projects)
  const labels = await resolveInviteRelationLabels(payload, req, roleIds, teamIds, projectIds)

  const existingUserRes = await payload.find({
    collection: 'users',
    where: {
      email: {
        equals: normalizeInviteEmail(invite.email),
      },
    },
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
  })

  const existingUserDoc = existingUserRes.docs[0]
  const inviterObj =
    invite.invitedBy && typeof invite.invitedBy === 'object'
      ? (invite.invitedBy as { displayName?: string | null; email?: string | null })
      : null

  return {
    id: invite.id,
    email: invite.email,
    displayName: invite.displayName || null,
    roles: labels.roleNames,
    teams: labels.teamNames,
    projects: labels.projectNames,
    message: invite.message || null,
    inviterName: inviterObj?.displayName || inviterObj?.email || null,
    expiresAt: invite.expiresAt,
    existingUser: Boolean(existingUserDoc),
    matchesAuthenticatedUser: Boolean(
      existingUserDoc && req?.user?.id && String(existingUserDoc.id) === String(req.user.id),
    ),
  }
}

async function issueSessionForUser({
  payload,
  req,
  userId,
}: {
  payload: Payload
  req: PayloadRequest
  userId: string | number
}): Promise<{ cookie: string; token: string; user: Record<string, unknown> }> {
  const collectionConfig = payload.collections?.users?.config as SanitizedCollectionConfig | undefined
  if (!collectionConfig?.auth) {
    throw new Error('Users collection auth configuration not found')
  }

  const dbUser = (await payload.db.findOne({
    collection: 'users',
    req,
    where: {
      id: {
        equals: userId,
      },
    },
  })) as Record<string, unknown> | null

  if (!dbUser) {
    throw new InvitationError('user_not_found', 'User account not found.', 500)
  }

  const fieldsToSignArgs: {
    collectionConfig: SanitizedCollectionConfig
    email: string
    sid?: string
    user: Record<string, unknown>
  } = {
    collectionConfig,
    email: String(dbUser.email || ''),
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

  const fieldsToSign = getFieldsToSign(
    fieldsToSignArgs as unknown as Parameters<typeof getFieldsToSign>[0],
  )
  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: collectionConfig.auth.tokenExpiration,
  })

  const cookie = generatePayloadCookie({
    collectionAuthConfig: collectionConfig.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  })

  return { cookie, token, user: dbUser }
}

/**
 * Accepts an invitation transactionally using either password onboarding/verification or Google OAuth.
 * Assigns specified roles, optional teams, and optional project memberships, then issues a Payload session.
 */
export async function acceptInvitation({
  payload,
  req,
  rawToken,
  mode,
  displayName,
  password,
  googleProfile,
}: {
  payload: Payload
  req: PayloadRequest
  rawToken: string
  mode: 'password' | 'google' | 'session'
  displayName?: string
  password?: string
  googleProfile?: GoogleUserProfile
}): Promise<{
  user: User
  cookie: string
  token: string
}> {
  const invite = await findInvitationByRawToken(payload, rawToken, req)
  const normalizedEmail = normalizeInviteEmail(invite.email)

  const invitedRoleIds = extractIds(invite.roles)
  const invitedTeamIds = extractIds(invite.teams)
  const invitedProjectIds = extractIds(invite.projects)

  const shouldCommit = await initTransaction(req)
  let targetUserId: string | number | undefined

  try {
    const existingUsers = await payload.find({
      collection: 'users',
      where: {
        email: {
          equals: normalizedEmail,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
    })

    const existingUser = existingUsers.docs[0]

    if (existingUser) {
      if (existingUser.status !== 'active') {
        throw new InvitationError(
          'account_inactive',
          'Your existing account is inactive or suspended. Contact an administrator.',
          403,
        )
      }

      // Existing users must authenticate before merging invited roles/teams/projects
      if (mode === 'session') {
        if (!req.user?.id || String(req.user.id) !== String(existingUser.id)) {
          throw new InvitationError(
            'auth_required',
            'Please sign in with the invited account to accept this invitation.',
            401,
          )
        }
      } else if (mode === 'password') {
        if (!password) {
          throw new InvitationError('password_required', 'Enter your account password to accept this invitation.', 400)
        }
        try {
          await payload.login({
            collection: 'users',
            data: {
              email: normalizedEmail,
              password,
            },
            req,
          })
        } catch {
          throw new InvitationError('invalid_credentials', 'Incorrect password for existing account.', 401)
        }
      } else if (mode === 'google') {
        if (!googleProfile?.emailVerified || !googleProfile.sub) {
          throw new InvitationError('google_email_unverified', 'Google account email must be verified.', 400)
        }

        const boundGoogleId = existingUser.googleAccount?.googleId
        if (boundGoogleId && boundGoogleId !== googleProfile.sub) {
          throw new InvitationError(
            'google_account_mismatch',
            'This account is linked to a different Google account.',
            403,
          )
        }
        if (!boundGoogleId && googleProfile.email !== normalizedEmail) {
          throw new InvitationError(
            'google_email_mismatch',
            `Please sign in with ${normalizedEmail} or sign in with your password first.`,
            403,
          )
        }
      }

      const mergedRoles = Array.from(
        new Set([...extractIds(existingUser.roles), ...invitedRoleIds].map(String)),
      ).map((id) => (Number.isNaN(Number(id)) ? id : Number(id)))

      const mergedTeams = Array.from(
        new Set([...extractIds(existingUser.teams), ...invitedTeamIds].map(String)),
      ).map((id) => (Number.isNaN(Number(id)) ? id : Number(id)))

      await payload.update({
        collection: 'users',
        id: existingUser.id,
        data: {
          roles: mergedRoles as number[],
          teams: mergedTeams as number[],
        },
        context: {
          allowInvitationRoleTeamGrant: true,
        },
        overrideAccess: true,
        req,
      })

      targetUserId = existingUser.id
    } else {
      // New user creation
      if (mode === 'session') {
        throw new InvitationError(
          'onboarding_required',
          'Set a password or continue with Google to create your account.',
          400,
        )
      }

      let userPassword = password?.trim() || ''
      const userData: Record<string, unknown> = {
        email: normalizedEmail,
        displayName: displayName?.trim() || invite.displayName || undefined,
        roles: invitedRoleIds,
        teams: invitedTeamIds,
        status: 'active',
      }

      if (mode === 'password') {
        if (userPassword.length < 8) {
          throw new InvitationError(
            'weak_password',
            'Password must be at least 8 characters long.',
            400,
          )
        }
        userData.password = userPassword
      } else if (mode === 'google') {
        if (!googleProfile?.emailVerified || !googleProfile.sub) {
          throw new InvitationError('google_email_unverified', 'Google account email must be verified.', 400)
        }

        const conflicting = await payload.find({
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

        if (conflicting.docs.length > 0) {
          throw new InvitationError(
            'already_linked',
            'This Google account is already connected to another user.',
            409,
          )
        }

        // Generate strong random internal password so Payload local auth schema stays valid
        userPassword = crypto.randomBytes(32).toString('hex')
        userData.password = userPassword
        if (!userData.displayName && googleProfile.name) {
          userData.displayName = googleProfile.name
        }
        userData.googleAccount = {
          googleId: googleProfile.sub,
          email: googleProfile.email,
          connectedAt: new Date().toISOString(),
        }
      }

      const createdUser = await payload.create({
        collection: 'users',
        data: userData as unknown as RequiredDataFromCollectionSlug<'users'>,
        context: {
          allowGoogleAccountMutation: mode === 'google',
        },
        overrideAccess: true,
        req,
      })

      targetUserId = createdUser.id
    }

    // Add user to any optional projects specified in the invitation
    if (invitedProjectIds.length > 0 && targetUserId !== undefined) {
      const targetProjects = await payload.find({
        collection: 'projects',
        where: {
          id: {
            in: invitedProjectIds,
          },
        },
        depth: 0,
        limit: invitedProjectIds.length,
        overrideAccess: true,
        req,
      })

      for (const project of targetProjects.docs) {
        const currentMembers = extractIds(project.members)
        if (!currentMembers.some((id) => String(id) === String(targetUserId))) {
          await payload.update({
            collection: 'projects',
            id: project.id,
            data: {
              members: [...currentMembers, targetUserId] as number[],
            },
            context: {
              skipScopeEnforcement: true,
            },
            overrideAccess: true,
            req,
          })
        }
      }
    }

    const acceptedAt = new Date().toISOString()
    await payload.update({
      collection: 'invitations',
      id: invite.id,
      data: {
        status: 'accepted',
        acceptedAt,
        acceptedUser: targetUserId as number,
        tokenHash: null,
      },
      context: {
        allowInvitationInternalMutation: true,
        skipInviteValidation: true,
        skipAutoInviteEmail: true,
      },
      overrideAccess: true,
      req,
    })

    if (shouldCommit) {
      await commitTransaction(req)
    }
  } catch (err) {
    await killTransaction(req)
    throw err
  }

  const finalUser = (await payload.findByID({
    collection: 'users',
    id: targetUserId!,
    depth: 0,
    overrideAccess: true,
  })) as User

  const session = await issueSessionForUser({
    payload,
    req,
    userId: finalUser.id,
  })

  void logAuditEvent({
    req,
    userId: finalUser.id,
    action: 'invitations.accept',
    module: 'invitations',
    resourceId: String(invite.id),
    details: {
      email: normalizedEmail,
      mode,
      roleIds: invitedRoleIds,
      teamIds: invitedTeamIds,
      projectIds: invitedProjectIds,
      acceptedUserId: finalUser.id,
    },
  })

  return {
    user: finalUser,
    cookie: session.cookie,
    token: session.token,
  }
}
