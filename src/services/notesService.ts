import type { Access, Payload, PayloadRequest, Where } from 'payload'
import { getRelationId, hasPermission, isActiveUser } from '@/access/rbac'
import type { Note, NoteFolder } from '@/payload-types'
import { logAuditEvent } from '@/services/auditService'

export class NotesError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

/**
 * Verifies the request belongs to an authenticated user with `active` status.
 */
export async function isActivePlatformUser(req: PayloadRequest): Promise<boolean> {
  return isActiveUser(req)
}

function extractUniqueIds(values: unknown): Array<string | number> {
  if (!Array.isArray(values)) return []
  const seen = new Set<string>()
  const ids: Array<string | number> = []
  for (const item of values) {
    const id = getRelationId(item)
    if (id !== undefined && id !== null) {
      const key = String(id)
      if (!seen.has(key)) {
        seen.add(key)
        ids.push(id)
      }
    }
  }
  return ids
}

/**
 * Note Folders access: requires matching `note-folders.*` role permission and strict owner isolation.
 */
export const noteFolderReadAccess: Access = async ({ req }) => {
  if (!(await hasPermission(req, 'note-folders.view'))) return false
  return {
    owner: {
      equals: req.user!.id,
    },
  }
}

export const noteFolderCreateAccess: Access = async ({ req }) =>
  hasPermission(req, 'note-folders.create')

export const noteFolderUpdateAccess: Access = async ({ req }) => {
  if (!(await hasPermission(req, 'note-folders.update'))) return false
  return {
    owner: {
      equals: req.user!.id,
    },
  }
}

export const noteFolderDeleteAccess: Access = async ({ req }) => {
  if (!(await hasPermission(req, 'note-folders.delete'))) return false
  return {
    owner: {
      equals: req.user!.id,
    },
  }
}

/**
 * Notes read access:
 * - Requires `notes.view` role permission
 * - Private by default (only owner can read private notes, regardless of admin role)
 * - Shared notes (`visibility === 'shared'`) are readable by users listed in `sharedWith`
 */
export const noteReadAccess: Access = async ({ req }) => {
  if (!(await hasPermission(req, 'notes.view'))) return false

  const userId = req.user!.id
  const filter: Where = {
    or: [
      {
        owner: {
          equals: userId,
        },
      },
      {
        and: [
          {
            visibility: {
              equals: 'shared',
            },
          },
          {
            sharedWith: {
              in: [userId],
            },
          },
        ],
      },
    ],
  }
  return filter
}

export const noteCreateAccess: Access = async ({ req }) => hasPermission(req, 'notes.create')

/**
 * Notes update access:
 * - Requires `notes.update` role permission
 * - Owner can always update their note
 * - Shared platform members listed in `sharedWithEdit` (and `sharedWith`) on a `shared` note can edit content
 */
export const noteUpdateAccess: Access = async ({ req }) => {
  if (!(await hasPermission(req, 'notes.update'))) return false

  const userId = req.user!.id
  const filter: Where = {
    or: [
      {
        owner: {
          equals: userId,
        },
      },
      {
        and: [
          {
            visibility: {
              equals: 'shared',
            },
          },
          {
            sharedWith: {
              in: [userId],
            },
          },
          {
            sharedWithEdit: {
              in: [userId],
            },
          },
        ],
      },
    ],
  }
  return filter
}

/**
 * Notes delete access: requires `notes.delete` role permission and note ownership.
 */
export const noteDeleteAccess: Access = async ({ req }) => {
  if (!(await hasPermission(req, 'notes.delete'))) return false
  return {
    owner: {
      equals: req.user!.id,
    },
  }
}

/**
 * Validates that a folder's `parent` exists, belongs to the same owner, and introduces no circular hierarchy.
 */
export async function validateNoteFolderParent({
  payload,
  req,
  folderId,
  parentId,
  ownerId,
}: {
  payload: Payload
  req: PayloadRequest
  folderId?: string | number
  parentId: string | number | null | undefined
  ownerId: string | number
}): Promise<void> {
  if (parentId === undefined || parentId === null || parentId === '') {
    return
  }

  if (folderId !== undefined && String(folderId) === String(parentId)) {
    throw new NotesError('folder_cycle', 'A folder cannot be its own parent.', 400)
  }

  // Walk ancestor chain up to 50 levels to guarantee cycle-free nesting and matching owner
  const visited = new Set<string>(folderId !== undefined ? [String(folderId)] : [])
  let currentId: string | number | undefined = parentId
  let depth = 0

  while (currentId !== undefined && currentId !== null && depth < 50) {
    const key = String(currentId)
    if (visited.has(key)) {
      throw new NotesError('folder_cycle', 'Circular folder nesting is not allowed.', 400)
    }
    visited.add(key)

    let folderDoc: NoteFolder | null = null
    try {
      folderDoc = (await payload.findByID({
        collection: 'note-folders',
        id: currentId,
        depth: 0,
        overrideAccess: true,
        req,
      })) as NoteFolder
    } catch {
      folderDoc = null
    }

    if (!folderDoc) {
      throw new NotesError('parent_not_found', 'Parent folder does not exist.', 400)
    }

    const parentOwnerId = getRelationId(folderDoc.owner)
    if (parentOwnerId === undefined || String(parentOwnerId) !== String(ownerId)) {
      throw new NotesError(
        'forbidden_parent_folder',
        'You can only nest folders inside folders you own.',
        403,
      )
    }

    currentId = getRelationId(folderDoc.parent)
    depth += 1
  }
}

/**
 * Reparents direct child folders and notes to the deleted folder's parent (or root) within the same transaction.
 */
export async function reparentChildrenOnFolderDelete({
  payload,
  req,
  folderId,
}: {
  payload: Payload
  req: PayloadRequest
  folderId: string | number
}): Promise<void> {
  let folderDoc: NoteFolder | null = null
  try {
    folderDoc = (await payload.findByID({
      collection: 'note-folders',
      id: folderId,
      depth: 0,
      overrideAccess: true,
      req,
    })) as NoteFolder
  } catch {
    return
  }

  if (!folderDoc) return

  const nextParentId = getRelationId(folderDoc.parent) ?? null

  const [childFolders, childNotes] = await Promise.all([
    payload.find({
      collection: 'note-folders',
      where: { parent: { equals: folderId } },
      depth: 0,
      limit: 500,
      overrideAccess: true,
      req,
    }),
    payload.find({
      collection: 'notes',
      where: { folder: { equals: folderId } },
      depth: 0,
      limit: 500,
      overrideAccess: true,
      req,
    }),
  ])

  for (const child of childFolders.docs) {
    await payload.update({
      collection: 'note-folders',
      id: child.id,
      data: {
        parent: nextParentId as number | null,
      },
      context: { skipNoteFolderValidation: true },
      overrideAccess: true,
      req,
    })
  }

  for (const note of childNotes.docs) {
    await payload.update({
      collection: 'notes',
      id: note.id,
      data: {
        folder: nextParentId as number | null,
      },
      context: { skipNoteValidation: true },
      overrideAccess: true,
      req,
    })
  }
}

/**
 * Validates note ownership, folder access, sharing members, and non-owner edit boundaries.
 */
export async function validateAndNormalizeNoteData({
  payload,
  req,
  data,
  operation,
  originalDoc,
}: {
  payload: Payload
  req: PayloadRequest
  data: Record<string, unknown>
  operation: 'create' | 'update'
  originalDoc?: Record<string, unknown>
}): Promise<Record<string, unknown>> {
  if (req.context?.skipNoteValidation) {
    return data
  }

  const actorId = req.user?.id
  let ownerId: string | number | undefined

  if (operation === 'create') {
    if (actorId !== undefined && actorId !== null) {
      data.owner = actorId
      ownerId = actorId
    } else {
      ownerId = getRelationId(data.owner)
    }

    if (!data.visibility) {
      data.visibility = 'private'
    }
  } else if (originalDoc) {
    ownerId = getRelationId(originalDoc.owner)
    const isActorOwner =
      !actorId || (ownerId !== undefined && String(actorId) === String(ownerId))

    if (!isActorOwner) {
      // Shared editors cannot alter ownership, sharing rules, or the owner's folder placement
      data.owner = originalDoc.owner
      data.visibility = originalDoc.visibility
      data.sharedWith = originalDoc.sharedWith
      data.sharedWithEdit = originalDoc.sharedWithEdit
      data.folder = originalDoc.folder
      return data
    }

    // Even owners cannot transfer note ownership silently via ordinary updates
    data.owner = originalDoc.owner
  }

  // Validate folder belongs to the note owner
  const targetFolderId = getRelationId('folder' in data ? data.folder : originalDoc?.folder)
  if (targetFolderId !== undefined && ownerId !== undefined) {
    let folderDoc: NoteFolder | null = null
    try {
      folderDoc = (await payload.findByID({
        collection: 'note-folders',
        id: targetFolderId,
        depth: 0,
        overrideAccess: true,
        req,
      })) as NoteFolder
    } catch {
      folderDoc = null
    }

    if (!folderDoc) {
      throw new NotesError('folder_not_found', 'Selected folder does not exist.', 400)
    }

    const folderOwnerId = getRelationId(folderDoc.owner)
    if (folderOwnerId === undefined || String(folderOwnerId) !== String(ownerId)) {
      throw new NotesError(
        'forbidden_folder',
        'Notes can only be placed into folders owned by the note owner.',
        403,
      )
    }
  }

  // Normalize sharedWith & sharedWithEdit (exclude owner, verify active platform users)
  const rawSharedWith =
    'sharedWith' in data ? data.sharedWith : originalDoc?.sharedWith
  const rawSharedEdit =
    'sharedWithEdit' in data ? data.sharedWithEdit : originalDoc?.sharedWithEdit

  const ownerKey = ownerId !== undefined ? String(ownerId) : null
  const editIds = extractUniqueIds(rawSharedEdit).filter((id) => String(id) !== ownerKey)
  const viewAndEditIds = Array.from(
    new Map(
      [...extractUniqueIds(rawSharedWith), ...editIds]
        .filter((id) => String(id) !== ownerKey)
        .map((id) => [String(id), id]),
    ).values(),
  )

  if (viewAndEditIds.length > 0) {
    const activeUsers = await payload.find({
      collection: 'users',
      where: {
        and: [{ id: { in: viewAndEditIds } }, { status: { equals: 'active' } }],
      },
      depth: 0,
      limit: viewAndEditIds.length,
      overrideAccess: true,
      req,
    })

    if (activeUsers.docs.length !== viewAndEditIds.length) {
      throw new NotesError(
        'invalid_shared_users',
        'Notes can only be shared with active platform members.',
        400,
      )
    }
  }

  if ('sharedWith' in data || 'sharedWithEdit' in data || operation === 'create') {
    data.sharedWith = viewAndEditIds
    data.sharedWithEdit = editIds
  }

  return data
}

export interface FolderTreeNode {
  id: number | string
  name: string
  description: string | null
  color: string | null
  parentId: number | string | null
  children: FolderTreeNode[]
}

/**
 * Builds the nested folder tree for the authenticated user.
 */
export function buildFolderTree(folders: NoteFolder[]): FolderTreeNode[] {
  const nodeMap = new Map<string, FolderTreeNode>()
  const roots: FolderTreeNode[] = []

  for (const folder of folders) {
    const parentId = getRelationId(folder.parent) ?? null
    nodeMap.set(String(folder.id), {
      id: folder.id,
      name: folder.name,
      description: folder.description || null,
      color: folder.color || null,
      parentId,
      children: [],
    })
  }

  for (const node of nodeMap.values()) {
    if (node.parentId !== null && nodeMap.has(String(node.parentId))) {
      nodeMap.get(String(node.parentId))!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const sortNodes = (list: FolderTreeNode[]) => {
    list.sort((a, b) => a.name.localeCompare(b.name))
    for (const item of list) {
      sortNodes(item.children)
    }
  }
  sortNodes(roots)

  return roots
}

/**
 * Collects a folder ID and all of its descendant folder IDs for recursive folder filtering.
 */
export function collectDescendantFolderIds(
  tree: FolderTreeNode[],
  targetFolderId: string | number,
): Array<string | number> {
  const targetKey = String(targetFolderId)

  const findNode = (nodes: FolderTreeNode[]): FolderTreeNode | null => {
    for (const node of nodes) {
      if (String(node.id) === targetKey) return node
      const found = findNode(node.children)
      if (found) return found
    }
    return null
  }

  const targetNode = findNode(tree)
  if (!targetNode) return [targetFolderId]

  const ids: Array<string | number> = []
  const walk = (node: FolderTreeNode) => {
    ids.push(node.id)
    for (const child of node.children) {
      walk(child)
    }
  }
  walk(targetNode)
  return ids
}

/**
 * Owner-only sharing update helper for a note.
 */
export async function updateNoteSharing({
  payload,
  req,
  noteId,
  visibility,
  sharedWith,
  sharedWithEdit,
}: {
  payload: Payload
  req: PayloadRequest
  noteId: string | number
  visibility: 'private' | 'shared'
  sharedWith?: Array<string | number>
  sharedWithEdit?: Array<string | number>
}): Promise<Note> {
  if (!(await isActivePlatformUser(req)) || !req.user?.id) {
    throw new NotesError('unauthorized', 'Authentication required.', 401)
  }

  if (!(await hasPermission(req, 'notes.share'))) {
    throw new NotesError('forbidden', 'You do not have permission to share notes.', 403)
  }

  let existing: Note | null = null
  try {
    existing = (await payload.findByID({
      collection: 'notes',
      id: noteId,
      depth: 0,
      overrideAccess: true,
      req,
    })) as Note
  } catch {
    existing = null
  }

  if (!existing) {
    throw new NotesError('not_found', 'Note not found.', 404)
  }

  const ownerId = getRelationId(existing.owner)
  if (ownerId === undefined || String(ownerId) !== String(req.user.id)) {
    throw new NotesError('forbidden', 'Only the note owner can change sharing settings.', 403)
  }

  const nextSharedWith =
    visibility === 'shared'
      ? sharedWith ?? extractUniqueIds(existing.sharedWith)
      : sharedWith ?? extractUniqueIds(existing.sharedWith)
  const nextSharedEdit =
    visibility === 'shared'
      ? sharedWithEdit ?? extractUniqueIds(existing.sharedWithEdit)
      : sharedWithEdit ?? extractUniqueIds(existing.sharedWithEdit)

  const updated = (await payload.update({
    collection: 'notes',
    id: existing.id,
    data: {
      visibility,
      sharedWith: nextSharedWith as number[],
      sharedWithEdit: nextSharedEdit as number[],
    },
    overrideAccess: false,
    user: req.user,
    req,
  })) as Note

  void logAuditEvent({
    req,
    userId: req.user.id,
    action: 'notes.share',
    module: 'notes',
    resourceId: String(existing.id),
    details: {
      visibility,
      sharedWithCount: nextSharedWith.length,
      sharedWithEditCount: nextSharedEdit.length,
    },
  })

  return updated
}
