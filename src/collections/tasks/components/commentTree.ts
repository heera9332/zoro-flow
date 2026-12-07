export interface CommentAuthorRef {
  id: string | number
  displayName?: string | null
  email?: string | null
}

export interface CommentRecord {
  id: string | number
  content?: Record<string, unknown> | null
  author?: CommentAuthorRef | string | number | null
  task?: { id: string | number } | string | number | null
  project?: { id: string | number } | string | number | null
  parentComment?: { id: string | number } | string | number | null
  isEdited?: boolean | null
  createdAt: string
  updatedAt: string
}

export interface CommentThreadNode {
  comment: CommentRecord
  replies: CommentThreadNode[]
}

export function extractRelationId(value: unknown): string | null {
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id: string | number }).id
    return id !== undefined && id !== null ? String(id) : null
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  return null
}

/**
 * Builds a deterministic, cycle-safe comment tree ordered chronologically by `createdAt`.
 * Orphaned replies (whose parentComment is missing from the fetched set or would form a cycle)
 * are promoted to root level so no comments are hidden.
 */
export function buildCommentTree(comments: CommentRecord[]): CommentThreadNode[] {
  const sorted = [...comments].sort((a, b) => {
    const ta = new Date(a.createdAt).getTime()
    const tb = new Date(b.createdAt).getTime()
    if (Number.isNaN(ta) || Number.isNaN(tb) || ta === tb) {
      return String(a.id).localeCompare(String(b.id))
    }
    return ta - tb
  })

  const nodeMap = new Map<string, CommentThreadNode>()
  for (const comment of sorted) {
    nodeMap.set(String(comment.id), { comment, replies: [] })
  }

  const attachedParent = new Map<string, string>()

  const wouldCreateCycle = (childId: string, parentId: string): boolean => {
    let cursor: string | undefined = parentId
    const visited = new Set<string>([childId])
    while (cursor) {
      if (visited.has(cursor)) return true
      visited.add(cursor)
      cursor = attachedParent.get(cursor)
    }
    return false
  }

  const roots: CommentThreadNode[] = []
  for (const comment of sorted) {
    const id = String(comment.id)
    const node = nodeMap.get(id)!
    const parentId = extractRelationId(comment.parentComment)

    if (parentId && parentId !== id && nodeMap.has(parentId) && !wouldCreateCycle(id, parentId)) {
      nodeMap.get(parentId)!.replies.push(node)
      attachedParent.set(id, parentId)
    } else {
      roots.push(node)
    }
  }

  return roots
}

export function countNestedReplies(node: CommentThreadNode): number {
  let count = node.replies.length
  for (const reply of node.replies) {
    count += countNestedReplies(reply)
  }
  return count
}

export function sanitizeCommentHref(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('/')) return trimmed
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}
