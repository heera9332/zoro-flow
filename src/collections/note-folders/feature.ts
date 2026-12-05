import type { CollectionConfig } from 'payload'
import type { NoteFolder } from '@/payload-types'
import { buildFolderTree, isActivePlatformUser } from '@/services/notesService'

export const noteFoldersEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/tree',
    method: 'get',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }
      if (!(await isActivePlatformUser(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const result = await req.payload.find({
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

      const folders = result.docs as NoteFolder[]
      const tree = buildFolderTree(folders)

      return Response.json({
        folders,
        tree,
      })
    },
  },
]
