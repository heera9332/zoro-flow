import type { CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { logAuditEvent } from '@/services/auditService'
import {
  buildInviteUrl,
  computeExpiryDate,
  generateInviteToken,
  hashInviteToken,
  InvitationError,
  sendInvitationEmail,
  validateInvitationTargets,
} from '@/services/invitationService'

export const invitationsHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      if (req.context?.allowInvitationInternalMutation) {
        return data
      }

      if (operation === 'update' && originalDoc) {
        if (originalDoc.status === 'accepted' || originalDoc.status === 'revoked') {
          throw new InvitationError(
            'immutable_invitation',
            `Invitations with status "${originalDoc.status}" cannot be modified.`,
            409,
          )
        }

        // Preserve server-controlled status and audit metadata on ordinary updates
        data.status = originalDoc.status
        data.invitedBy = originalDoc.invitedBy
        data.acceptedAt = originalDoc.acceptedAt
        data.acceptedUser = originalDoc.acceptedUser
        data.tokenHash = originalDoc.tokenHash
        data.emailDeliveryStatus = originalDoc.emailDeliveryStatus
        data.lastSentAt = originalDoc.lastSentAt
      }

      if (!req.context?.skipInviteValidation) {
        const validated = await validateInvitationTargets({
          payload: req.payload,
          req,
          email: data.email ?? originalDoc?.email,
          roles: data.roles ?? originalDoc?.roles,
          teams: 'teams' in data ? data.teams : originalDoc?.teams,
          projects: 'projects' in data ? data.projects : originalDoc?.projects,
          excludeInvitationId: originalDoc?.id,
        })

        data.email = validated.email
        data.roles = validated.roleIds
        data.teams = validated.teamIds
        data.projects = validated.projectIds
      }

      if (operation === 'create') {
        const rawToken = generateInviteToken()
        data.tokenHash = hashInviteToken(rawToken)
        data.status = 'pending'
        data.expiresAt = data.expiresAt || computeExpiryDate()
        data.emailDeliveryStatus = 'not_configured'
        if (req.user?.id) {
          data.invitedBy = req.user.id
        }
        req.context._pendingRawInviteToken = rawToken
      }

      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      const pendingRawToken =
        typeof req.context?._pendingRawInviteToken === 'string'
          ? req.context._pendingRawInviteToken
          : null

      if (!req.context?.skipAutoInviteEmail && operation === 'create' && pendingRawToken) {
        const roleIds = Array.isArray(doc.roles)
          ? doc.roles
              .map((item: unknown) => getRelationId(item))
              .filter((v: string | number | undefined): v is string | number => v !== undefined)
          : []
        const teamIds = Array.isArray(doc.teams)
          ? doc.teams
              .map((item: unknown) => getRelationId(item))
              .filter((v: string | number | undefined): v is string | number => v !== undefined)
          : []
        const projectIds = Array.isArray(doc.projects)
          ? doc.projects
              .map((item: unknown) => getRelationId(item))
              .filter((v: string | number | undefined): v is string | number => v !== undefined)
          : []

        const [rolesRes, teamsRes, projectsRes] = await Promise.all([
          roleIds.length
            ? req.payload.find({
                collection: 'roles',
                where: { id: { in: roleIds } },
                depth: 0,
                limit: roleIds.length,
                overrideAccess: true,
                req,
              })
            : Promise.resolve({ docs: [] }),
          teamIds.length
            ? req.payload.find({
                collection: 'teams',
                where: { id: { in: teamIds } },
                depth: 0,
                limit: teamIds.length,
                overrideAccess: true,
                req,
              })
            : Promise.resolve({ docs: [] }),
          projectIds.length
            ? req.payload.find({
                collection: 'projects',
                where: { id: { in: projectIds } },
                depth: 0,
                limit: projectIds.length,
                overrideAccess: true,
                req,
              })
            : Promise.resolve({ docs: [] }),
        ])

        const inviterName =
          (req.user as { displayName?: string | null; email?: string } | null)?.displayName ||
          (req.user as { email?: string } | null)?.email ||
          'An administrator'

        const emailRes = await sendInvitationEmail({
          payload: req.payload,
          toEmail: doc.email,
          inviteUrl: buildInviteUrl(pendingRawToken, req),
          inviterName,
          roleNames: rolesRes.docs.map((r) => r.name),
          teamNames: teamsRes.docs.map((t) => t.name),
          projectNames: projectsRes.docs.map((p) => p.title),
          customMessage: doc.message,
          expiresAt: doc.expiresAt,
        })

        await req.payload.update({
          collection: 'invitations',
          id: doc.id,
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
        })
      }

      if (!req.context?.skipAutoInviteEmail) {
        void logAuditEvent({
          req,
          action: `invitations.${operation}`,
          module: 'invitations',
          resourceId: String(doc.id),
          details: {
            email: doc.email,
            status: doc.status,
          },
        })
      }
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'invitations.delete',
        module: 'invitations',
        resourceId: String(doc.id),
        details: {
          email: doc.email,
          status: doc.status,
        },
      })
    },
  ],
}
