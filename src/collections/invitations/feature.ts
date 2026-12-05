import type { CollectionConfig, PayloadRequest } from 'payload'
import {
  acceptInvitation,
  createInvitation,
  InvitationError,
  resendInvitation,
  revokeInvitation,
  verifyInvitationToken,
} from '@/services/invitationService'

async function readJsonBody(req: PayloadRequest): Promise<Record<string, unknown> | null> {
  try {
    const rawReq = req as PayloadRequest & { data?: unknown; body?: unknown }
    if (typeof req.json === 'function') {
      return (await req.json()) as Record<string, unknown>
    }
    if (rawReq.data && typeof rawReq.data === 'object') {
      return rawReq.data as Record<string, unknown>
    }
    if (rawReq.body && typeof rawReq.body === 'object' && !(rawReq.body instanceof ReadableStream)) {
      return rawReq.body as unknown as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

export const invitationsEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/send',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const body = await readJsonBody(req)
      if (!body) {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }

      try {
        const result = await createInvitation({
          payload: req.payload,
          req,
          input: {
            email: body.email,
            displayName: body.displayName,
            roles: body.roles,
            teams: body.teams,
            projects: body.projects,
            message: body.message,
            expiresInDays: body.expiresInDays,
          },
        })

        return Response.json(
          {
            success: true,
            doc: result.doc,
            inviteUrl: result.inviteUrl,
            emailDeliveryStatus: result.emailDeliveryStatus,
          },
          { status: 201 },
        )
      } catch (err) {
        if (err instanceof InvitationError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
  {
    path: '/verify',
    method: 'get',
    handler: async (req) => {
      const token =
        req.searchParams?.get('token') ||
        (typeof req.query?.token === 'string' ? req.query.token : '') ||
        ''

      try {
        const invitation = await verifyInvitationToken({
          payload: req.payload,
          req,
          rawToken: token,
        })

        return Response.json({ valid: true, invitation })
      } catch (err) {
        if (err instanceof InvitationError) {
          return Response.json(
            { valid: false, error: err.message, code: err.code },
            { status: err.status },
          )
        }
        throw err
      }
    },
  },
  {
    path: '/accept',
    method: 'post',
    handler: async (req) => {
      const body = await readJsonBody(req)
      if (!body) {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }

      const token = typeof body.token === 'string' ? body.token : ''
      const mode = body.mode === 'session' ? 'session' : 'password'
      const displayName = typeof body.displayName === 'string' ? body.displayName : undefined
      const password = typeof body.password === 'string' ? body.password : undefined

      try {
        const result = await acceptInvitation({
          payload: req.payload,
          req,
          rawToken: token,
          mode,
          displayName,
          password,
        })

        const adminRoute = req.payload.config.routes?.admin || '/admin'
        const headers = new Headers()
        headers.append('Set-Cookie', result.cookie)

        return Response.json(
          {
            success: true,
            redirectTo: adminRoute,
            user: {
              id: result.user.id,
              email: result.user.email,
              displayName: result.user.displayName ?? null,
            },
          },
          { status: 200, headers },
        )
      } catch (err) {
        if (err instanceof InvitationError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
  {
    path: '/:id/resend',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const id = req.routeParams?.id
      if (!id) {
        return Response.json({ error: 'Invitation ID is required' }, { status: 400 })
      }

      try {
        const result = await resendInvitation({
          payload: req.payload,
          req,
          invitationId: id as string | number,
        })

        return Response.json({
          success: true,
          doc: result.doc,
          inviteUrl: result.inviteUrl,
          emailDeliveryStatus: result.emailDeliveryStatus,
        })
      } catch (err) {
        if (err instanceof InvitationError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
  {
    path: '/:id/revoke',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const id = req.routeParams?.id
      if (!id) {
        return Response.json({ error: 'Invitation ID is required' }, { status: 400 })
      }

      try {
        const doc = await revokeInvitation({
          payload: req.payload,
          req,
          invitationId: id as string | number,
        })

        return Response.json({
          success: true,
          doc,
        })
      } catch (err) {
        if (err instanceof InvitationError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
]
