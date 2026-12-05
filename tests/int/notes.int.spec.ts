// @vitest-environment node
import { getPayload, Payload, PayloadRequest } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, afterAll, expect } from 'vitest'
import { getRelationId } from '@/access/rbac'
import { NoteFolders } from '@/collections/note-folders'
import { Notes } from '@/collections/notes'
import { createLexicalContent } from '@/fields/defaultLexical'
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

describe('Notes & Nested Folders Feature', () => {
  let superAdminRoleId: number
  let devRoleId: number

  let ownerUser: User
  let viewerUser: User
  let editorUser: User
  let outsiderUser: User
  let adminUser: User
  let inactiveUser: User

  const createdNoteIds: number[] = []
  const createdFolderIds: number[] = []
  const createdUserIds: number[] = []

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await seedPermissions(payload)

    const rolesRes = await payload.find({
      collection: 'roles',
      where: {
        slug: {
          in: ['super-admin', 'developer'],
        },
      },
      depth: 0,
      limit: 10,
      overrideAccess: true,
    })

    superAdminRoleId = rolesRes.docs.find((r) => r.slug === 'super-admin')!.id
    devRoleId = rolesRes.docs.find((r) => r.slug === 'developer')!.id

    const suffix = Date.now()

    const createTestUser = async (prefix: string, roleId: number, status: 'active' | 'inactive' = 'active') => {
      const user = await payload.create({
        collection: 'users',
        data: {
          email: `notes-${prefix}-${suffix}@zoroflow.test`,
          password: 'Password123!',
          displayName: `Notes ${prefix}`,
          roles: [roleId],
          status,
        },
        overrideAccess: true,
      })
      createdUserIds.push(user.id)
      return user
    }

    ownerUser = await createTestUser('owner', devRoleId)
    viewerUser = await createTestUser('viewer', devRoleId)
    editorUser = await createTestUser('editor', devRoleId)
    outsiderUser = await createTestUser('outsider', devRoleId)
    adminUser = await createTestUser('admin', superAdminRoleId)
    inactiveUser = await createTestUser('inactive', devRoleId, 'inactive')
  })

  afterAll(async () => {
    for (const id of createdNoteIds) {
      try {
        await payload.delete({ collection: 'notes', id, overrideAccess: true })
      } catch {}
    }
    for (const id of createdFolderIds) {
      try {
        await payload.delete({ collection: 'note-folders', id, overrideAccess: true })
      } catch {}
    }
    for (const id of createdUserIds) {
      try {
        await payload.delete({ collection: 'users', id, overrideAccess: true })
      } catch {}
    }
  })

  describe('Default Private Notes & Access Isolation', () => {
    it('creates notes as private by default and denies unauthenticated, inactive, other users, and even admins', async () => {
      const note = await payload.create({
        collection: 'notes',
        user: ownerUser,
        overrideAccess: false,
        data: {
          title: 'Owner Secret Note',
          content: createLexicalContent('Confidential personal notes'),
        } as never,
      })
      createdNoteIds.push(note.id)

      expect(note.visibility).toBe('private')
      expect(getRelationId(note.owner)).toBe(ownerUser.id)

      // Owner can read
      const ownerRead = await payload.findByID({
        collection: 'notes',
        id: note.id,
        user: ownerUser,
        overrideAccess: false,
      })
      expect(ownerRead.title).toBe('Owner Secret Note')

      // Unauthenticated user is denied
      await expect(
        payload.findByID({
          collection: 'notes',
          id: note.id,
          user: null,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      // Inactive user, outsider, and even super-admin cannot read another user's private note
      for (const actor of [inactiveUser, outsiderUser, adminUser]) {
        await expect(
          payload.findByID({
            collection: 'notes',
            id: note.id,
            user: actor,
            overrideAccess: false,
          }),
        ).rejects.toThrow()
      }
    })

    it('prevents owner spoofing on create', async () => {
      const spoofAttempt = await payload.create({
        collection: 'notes',
        user: ownerUser,
        overrideAccess: false,
        data: {
          title: 'Spoof Owner Attempt',
          owner: outsiderUser.id,
        } as never,
      })
      createdNoteIds.push(spoofAttempt.id)
      expect(getRelationId(spoofAttempt.owner)).toBe(ownerUser.id)
    })
  })

  describe('Separate NoteFolders Schema & Nested Folders', () => {
    it('supports nested folders, prevents circular hierarchies and cross-user folder access, and reparents safely on delete', async () => {
      const rootFolder = await payload.create({
        collection: 'note-folders',
        user: ownerUser,
        overrideAccess: false,
        data: {
          name: 'Work Root',
          color: 'blue',
        } as never,
      })
      createdFolderIds.push(rootFolder.id)

      const childFolder = await payload.create({
        collection: 'note-folders',
        user: ownerUser,
        overrideAccess: false,
        data: {
          name: 'Architecture',
          parent: rootFolder.id,
          color: 'emerald',
        } as never,
      })
      createdFolderIds.push(childFolder.id)

      const grandchildFolder = await payload.create({
        collection: 'note-folders',
        user: ownerUser,
        overrideAccess: false,
        data: {
          name: 'RFCs',
          parent: childFolder.id,
        } as never,
      })
      createdFolderIds.push(grandchildFolder.id)

      // Self-parenting cycle rejected
      await expect(
        payload.update({
          collection: 'note-folders',
          id: rootFolder.id,
          user: ownerUser,
          overrideAccess: false,
          data: { parent: rootFolder.id },
        }),
      ).rejects.toThrow(/own parent|circular/i)

      // Ancestor -> descendant cycle rejected (rootFolder.parent = grandchildFolder)
      await expect(
        payload.update({
          collection: 'note-folders',
          id: rootFolder.id,
          user: ownerUser,
          overrideAccess: false,
          data: { parent: grandchildFolder.id },
        }),
      ).rejects.toThrow(/circular/i)

      // Outsider cannot read owner's folder or nest inside it or place a note inside it
      await expect(
        payload.findByID({
          collection: 'note-folders',
          id: rootFolder.id,
          user: outsiderUser,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      await expect(
        payload.create({
          collection: 'note-folders',
          user: outsiderUser,
          overrideAccess: false,
          data: { name: 'Hijack Subfolder', parent: rootFolder.id } as never,
        }),
      ).rejects.toThrow()

      await expect(
        payload.create({
          collection: 'notes',
          user: outsiderUser,
          overrideAccess: false,
          data: { title: 'Hijack Note', folder: rootFolder.id } as never,
        }),
      ).rejects.toThrow()

      // Place a note inside childFolder, verify GET /note-folders/tree & recursive folder filter
      const nestedNote = await payload.create({
        collection: 'notes',
        user: ownerUser,
        overrideAccess: false,
        data: {
          title: 'RFC 001',
          folder: grandchildFolder.id,
        } as never,
      })
      createdNoteIds.push(nestedNote.id)

      const treeEndpoint = findCollectionEndpoint(NoteFolders, '/tree', 'get')
      const treeRes = await treeEndpoint.handler({
        payload,
        user: ownerUser,
        headers: new Headers(),
      } as unknown as PayloadRequest)
      expect(treeRes.status).toBe(200)
      const treeJson = (await treeRes.json()) as {
        tree: Array<{ id: number; children: Array<{ id: number; children: Array<{ id: number }> }> }>
      }
      const rootNode = treeJson.tree.find((n) => n.id === rootFolder.id)!
      expect(rootNode.children[0].id).toBe(childFolder.id)
      expect(rootNode.children[0].children[0].id).toBe(grandchildFolder.id)

      // Workspace endpoint with scope=folder&folderId=rootFolder includes notes in nested grandchildFolder
      const workspaceEndpoint = findCollectionEndpoint(Notes, '/workspace', 'get')
      const wsRes = await workspaceEndpoint.handler({
        payload,
        user: ownerUser,
        headers: new Headers(),
        searchParams: new URLSearchParams({
          scope: 'folder',
          folderId: String(rootFolder.id),
        }),
      } as unknown as PayloadRequest)
      expect(wsRes.status).toBe(200)
      const wsJson = (await wsRes.json()) as { notes: Array<{ id: number }> }
      expect(wsJson.notes.some((n) => n.id === nestedNote.id)).toBe(true)

      // Deleting childFolder reparents grandchildFolder to rootFolder instead of breaking FK or losing data
      await payload.delete({
        collection: 'note-folders',
        id: childFolder.id,
        user: ownerUser,
        overrideAccess: false,
      })

      const reparentedGrandchild = await payload.findByID({
        collection: 'note-folders',
        id: grandchildFolder.id,
        depth: 0,
        user: ownerUser,
        overrideAccess: false,
      })
      expect(reparentedGrandchild.parent).toBe(rootFolder.id)
    })
  })

  describe('Sharing Notes with Platform Members', () => {
    it('allows sharing with view-only and edit-enabled platform members while blocking unauthorized edits and unshared users', async () => {
      const shareEndpoint = findCollectionEndpoint(Notes, '/:id/share', 'patch')

      const note = await payload.create({
        collection: 'notes',
        user: ownerUser,
        overrideAccess: false,
        data: {
          title: 'Team Design Doc',
          content: createLexicalContent('Initial draft'),
        } as never,
      })
      createdNoteIds.push(note.id)

      // Reject sharing with an inactive user
      const badShareRes = await shareEndpoint.handler({
        payload,
        user: ownerUser,
        routeParams: { id: note.id },
        headers: new Headers(),
        json: async () => ({
          visibility: 'shared',
          sharedWith: [inactiveUser.id],
          sharedWithEdit: [],
        }),
      } as unknown as PayloadRequest)
      expect(badShareRes.status).toBe(400)

      // Non-owner cannot share someone else's note
      const outsiderShareRes = await shareEndpoint.handler({
        payload,
        user: outsiderUser,
        routeParams: { id: note.id },
        headers: new Headers(),
        json: async () => ({
          visibility: 'shared',
          sharedWith: [outsiderUser.id],
        }),
      } as unknown as PayloadRequest)
      expect(outsiderShareRes.status).toBe(403)

      // Owner shares with viewerUser (view-only) and editorUser (view + edit)
      const shareRes = await shareEndpoint.handler({
        payload,
        user: ownerUser,
        routeParams: { id: note.id },
        headers: new Headers(),
        json: async () => ({
          visibility: 'shared',
          sharedWith: [viewerUser.id],
          sharedWithEdit: [editorUser.id],
        }),
      } as unknown as PayloadRequest)
      expect(shareRes.status).toBe(200)

      // Unshared outsider still cannot read
      await expect(
        payload.findByID({
          collection: 'notes',
          id: note.id,
          user: outsiderUser,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      // Viewer can read, but cannot update or delete
      const viewerRead = await payload.findByID({
        collection: 'notes',
        id: note.id,
        user: viewerUser,
        overrideAccess: false,
      })
      expect(viewerRead.title).toBe('Team Design Doc')

      await expect(
        payload.update({
          collection: 'notes',
          id: note.id,
          user: viewerUser,
          overrideAccess: false,
          data: { title: 'Viewer Hijack' },
        }),
      ).rejects.toThrow()

      await expect(
        payload.delete({
          collection: 'notes',
          id: note.id,
          user: viewerUser,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      // Editor can read and update title/content, but cannot alter sharing/owner or delete
      const editorUpdated = await payload.update({
        collection: 'notes',
        id: note.id,
        user: editorUser,
        overrideAccess: false,
        data: {
          title: 'Team Design Doc v2',
          visibility: 'private',
          sharedWith: [outsiderUser.id],
          owner: editorUser.id,
        } as never,
      })
      expect(editorUpdated.title).toBe('Team Design Doc v2')
      expect(editorUpdated.visibility).toBe('shared')
      expect(getRelationId(editorUpdated.owner)).toBe(ownerUser.id)
      expect((editorUpdated.sharedWith || []).map(getRelationId)).not.toContain(outsiderUser.id)

      await expect(
        payload.delete({
          collection: 'notes',
          id: note.id,
          user: editorUser,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      // Workspace scope=shared-with-me lists the shared note for viewerUser
      const workspaceEndpoint = findCollectionEndpoint(Notes, '/workspace', 'get')
      const sharedWsRes = await workspaceEndpoint.handler({
        payload,
        user: viewerUser,
        headers: new Headers(),
        searchParams: new URLSearchParams({ scope: 'shared-with-me' }),
      } as unknown as PayloadRequest)
      expect(sharedWsRes.status).toBe(200)
      const sharedWsJson = (await sharedWsRes.json()) as { notes: Array<{ id: number }> }
      expect(sharedWsJson.notes.some((n) => n.id === note.id)).toBe(true)

      // Owner toggles visibility back to private -> viewer and editor lose access immediately
      const unshareRes = await shareEndpoint.handler({
        payload,
        user: ownerUser,
        routeParams: { id: note.id },
        headers: new Headers(),
        json: async () => ({
          visibility: 'private',
        }),
      } as unknown as PayloadRequest)
      expect(unshareRes.status).toBe(200)

      for (const formerMember of [viewerUser, editorUser]) {
        await expect(
          payload.findByID({
            collection: 'notes',
            id: note.id,
            user: formerMember,
            overrideAccess: false,
          }),
        ).rejects.toThrow()
      }
    })
  })
})
