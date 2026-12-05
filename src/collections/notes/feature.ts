import type { CollectionConfig, PayloadRequest, Where } from 'payload'
import type { NoteFolder } from '@/payload-types'
import {
  buildFolderTree,
  collectDescendantFolderIds,
  isActivePlatformUser,
  NotesError,
  updateNoteSharing,
} from '@/services/notesService'

export const notesEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/workspace',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }
      if (!(await isActivePlatformUser(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const scopeParam =
        req.searchParams?.get('scope') ||
        (typeof req.query?.scope === 'string' ? req.query.scope : 'all')
      const folderIdParam =
        req.searchParams?.get('folderId') ||
        (typeof req.query?.folderId === 'string' ? req.query.folderId : '')
      const searchParam = (
        req.searchParams?.get('search') ||
        (typeof req.query?.search === 'string' ? req.query.search : '') ||
        ''
      ).trim()
      const pageRaw = Number(
        req.searchParams?.get('page') ||
          (typeof req.query?.page === 'string' ? req.query.page : '1'),
      )
      const limitRaw = Number(
        req.searchParams?.get('limit') ||
          (typeof req.query?.limit === 'string' ? req.query.limit : '50'),
      )
      const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1
      const limit =
        Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(Math.floor(limitRaw), 100) : 50

      const foldersResult = await req.payload.find({
        collection: 'note-folders',
        where: {
          owner: {
            equals: req.user.id,
          },
        },
        depth: 0,
        limit: 500,
        sort: 'name',
        overrideAccess: false,
        user: req.user,
        req,
      })

      const folders = foldersResult.docs as NoteFolder[]
      const tree = buildFolderTree(folders)

      const conditions: Where[] = []

      if (scopeParam === 'private') {
        conditions.push({ owner: { equals: req.user.id } })
        conditions.push({ visibility: { equals: 'private' } })
      } else if (scopeParam === 'mine') {
        conditions.push({ owner: { equals: req.user.id } })
      } else if (scopeParam === 'shared-with-me') {
        conditions.push({ owner: { not_equals: req.user.id } })
        conditions.push({ visibility: { equals: 'shared' } })
        conditions.push({ sharedWith: { in: [req.user.id] } })
      } else if (scopeParam === 'folder' && folderIdParam) {
        const targetFolderIds = collectDescendantFolderIds(tree, folderIdParam)
        conditions.push({ owner: { equals: req.user.id } })
        conditions.push({ folder: { in: targetFolderIds } })
      }

      if (searchParam) {
        conditions.push({ title: { contains: searchParam } })
      }

      const where: Where | undefined =
        conditions.length === 0
          ? undefined
          : conditions.length === 1
            ? conditions[0]
            : { and: conditions }

      const notesResult = await req.payload.find({
        collection: 'notes',
        where,
        depth: 1,
        limit,
        page,
        sort: '-pinned,-updatedAt',
        overrideAccess: false,
        user: req.user,
        req,
      })

      return Response.json({
        folders,
        tree,
        notes: notesResult.docs,
        totalDocs: notesResult.totalDocs,
        page: notesResult.page,
        totalPages: notesResult.totalPages,
      })
    },
  },
  {
    path: '/share-candidates',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }
      if (!(await isActivePlatformUser(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const query = (
        req.searchParams?.get('query') ||
        (typeof req.query?.query === 'string' ? req.query.query : '') ||
        ''
      ).trim()

      const conditions: Where[] = [
        { status: { equals: 'active' } },
        { id: { not_equals: req.user.id } },
      ]

      if (query) {
        conditions.push({
          or: [{ displayName: { contains: query } }, { email: { contains: query } }],
        })
      }

      const usersResult = await req.payload.find({
        collection: 'users',
        where: { and: conditions },
        depth: 0,
        limit: 50,
        sort: 'displayName',
        overrideAccess: true,
        req,
      })

      return Response.json({
        users: usersResult.docs.map((u) => ({
          id: u.id,
          displayName: u.displayName || '',
          email: u.email,
        })),
      })
    },
  },
  {
    path: '/:id/share',
    method: 'patch',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const noteId = req.routeParams?.id
      if (!noteId) {
        return Response.json({ error: 'Note ID is required' }, { status: 400 })
      }

      let body: Record<string, unknown> | undefined
      try {
        const rawReq = req as PayloadRequest & { data?: unknown; body?: unknown }
        if (typeof req.json === 'function') {
          body = (await req.json()) as Record<string, unknown>
        } else if (rawReq.data && typeof rawReq.data === 'object') {
          body = rawReq.data as Record<string, unknown>
        } else if (rawReq.body && typeof rawReq.body === 'object' && !(rawReq.body instanceof ReadableStream)) {
          body = rawReq.body as Record<string, unknown>
        }
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }

      if (!body || (body.visibility !== 'private' && body.visibility !== 'shared')) {
        return Response.json(
          { error: 'visibility must be "private" or "shared"' },
          { status: 400 },
        )
      }

      try {
        const updated = await updateNoteSharing({
          payload: req.payload,
          req,
          noteId: noteId as string | number,
          visibility: body.visibility,
          sharedWith: Array.isArray(body.sharedWith)
            ? (body.sharedWith as Array<string | number>)
            : undefined,
          sharedWithEdit: Array.isArray(body.sharedWithEdit)
            ? (body.sharedWithEdit as Array<string | number>)
            : undefined,
        })

        return Response.json({
          success: true,
          doc: updated,
        })
      } catch (err) {
        if (err instanceof NotesError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
]
