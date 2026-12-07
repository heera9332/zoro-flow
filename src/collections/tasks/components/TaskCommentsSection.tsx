'use client'

import { toast, useAuth, useConfig, useDocumentInfo } from '@payloadcms/ui'
import {
  Check,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Pencil,
  RefreshCw,
  Reply,
  Trash2,
  X,
} from 'lucide-react'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { QuickRichTextInput } from './QuickRichTextInput'
import {
  type CommentRecord,
  type CommentThreadNode,
  buildCommentTree,
  countNestedReplies,
  extractRelationId,
  sanitizeCommentHref,
} from './commentTree'

interface LexicalNodeLike {
  type?: string
  text?: string
  format?: number | string
  tag?: string
  listType?: string
  url?: string
  fields?: { url?: string }
  mentionName?: string
  __mentionName?: string
  children?: LexicalNodeLike[]
}

const FORMAT_BOLD = 1
const FORMAT_ITALIC = 2
const FORMAT_STRIKETHROUGH = 4
const FORMAT_UNDERLINE = 8
const FORMAT_CODE = 16

function formatRelativeTime(dateInput: string): string {
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays}d ago`

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function getAuthorDisplay(author: CommentRecord['author']): { name: string; initial: string } {
  if (author && typeof author === 'object') {
    const label = author.displayName?.trim() || author.email || `User #${author.id}`
    return {
      name: label,
      initial: label.charAt(0).toUpperCase() || '?',
    }
  }
  const fallback = author ? `User #${String(author)}` : 'Unknown User'
  return {
    name: fallback,
    initial: fallback.charAt(0).toUpperCase() || '?',
  }
}

function normalizeIdForPayload(id: string | number): string | number {
  if (typeof id === 'number') return id
  if (/^\d+$/.test(id.trim())) return Number(id.trim())
  return id
}

function renderLexicalNodes(nodes: LexicalNodeLike[], keyPrefix: string): React.ReactNode {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`

    if (node.type === 'linebreak') {
      return <br key={key} />
    }

    if (node.type === 'mention') {
      const label = node.mentionName || node.__mentionName || node.text?.replace(/^@/, '') || 'user'
      return (
        <span className="lexical-mention" key={key}>
          @{label}
        </span>
      )
    }

    if (node.type === 'text') {
      let content: React.ReactNode = node.text ?? ''
      const fmt = typeof node.format === 'number' ? node.format : 0
      if (fmt & FORMAT_CODE) {
        content = (
          <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[11.5px]">
            {content}
          </code>
        )
      }
      if (fmt & FORMAT_BOLD) content = <strong>{content}</strong>
      if (fmt & FORMAT_ITALIC) content = <em>{content}</em>
      if (fmt & FORMAT_UNDERLINE) content = <u>{content}</u>
      if (fmt & FORMAT_STRIKETHROUGH) content = <s>{content}</s>
      return <React.Fragment key={key}>{content}</React.Fragment>
    }

    const children = Array.isArray(node.children) ? renderLexicalNodes(node.children, key) : null

    if (node.type === 'link' || node.type === 'autolink') {
      const safeHref = sanitizeCommentHref(node.fields?.url ?? node.url)
      if (!safeHref) {
        return <React.Fragment key={key}>{children}</React.Fragment>
      }
      const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://')
      return (
        <a
          className="text-foreground underline underline-offset-2 hover:opacity-80"
          href={safeHref}
          key={key}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          target={isExternal ? '_blank' : undefined}
        >
          {children}
        </a>
      )
    }

    if (node.type === 'heading') {
      return (
        <div className="my-1 font-semibold text-foreground" key={key}>
          {children}
        </div>
      )
    }

    if (node.type === 'quote') {
      return (
        <blockquote
          className="my-1.5 border-0 border-l-2 border-solid border-border pl-3 text-muted-foreground italic"
          key={key}
        >
          {children}
        </blockquote>
      )
    }

    if (node.type === 'list') {
      if (node.listType === 'number') {
        return (
          <ol className="my-1 list-decimal pl-5 space-y-0.5" key={key}>
            {children}
          </ol>
        )
      }
      return (
        <ul className="my-1 list-disc pl-5 space-y-0.5" key={key}>
          {children}
        </ul>
      )
    }

    if (node.type === 'listitem') {
      return <li key={key}>{children}</li>
    }

    return (
      <p className="m-0 leading-relaxed [&+p]:mt-1.5" key={key}>
        {children}
      </p>
    )
  })
}

function CommentRichContent({ content }: { content?: Record<string, unknown> | null }) {
  const rootChildren = useMemo(() => {
    const root = content?.root as { children?: LexicalNodeLike[] } | undefined
    return Array.isArray(root?.children) ? root.children : []
  }, [content])

  if (rootChildren.length === 0) {
    return <span className="text-[12px] italic text-muted-foreground">(Empty comment)</span>
  }

  return (
    <div className="text-[13px] text-foreground break-words">
      {renderLexicalNodes(rootChildren, 'lexical')}
    </div>
  )
}

interface CommentThreadItemProps {
  apiRoute: string
  canAdminAll: boolean
  canCreate: boolean
  currentUserId?: string | number
  depth: number
  node: CommentThreadNode
  onCommentsMutated: () => Promise<void>
  onLocalPatch: (updated: CommentRecord) => void
  onLocalPrependReply: (created: CommentRecord) => void
  taskId: string | number
}

function CommentThreadItem({
  apiRoute,
  canAdminAll,
  canCreate,
  currentUserId,
  depth,
  node,
  onCommentsMutated,
  onLocalPatch,
  onLocalPrependReply,
  taskId,
}: CommentThreadItemProps) {
  const { comment, replies } = node
  const authorId = extractRelationId(comment.author)
  const isAuthor = Boolean(currentUserId && authorId && String(authorId) === String(currentUserId))
  const canModify = isAuthor || canAdminAll
  const { name: authorName, initial: authorInitial } = getAuthorDisplay(comment.author)

  const [isReplying, setIsReplying] = useState(false)
  const [replyContent, setReplyContent] = useState<Record<string, unknown> | null>(null)
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)

  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState<Record<string, unknown> | null>(
    comment.content ?? null
  )
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const [collapsed, setCollapsed] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const totalNestedReplies = useMemo(() => countNestedReplies(node), [node])

  const handleSubmitReply = async () => {
    if (!replyContent || isSubmittingReply) return

    setIsSubmittingReply(true)
    setActionError(null)
    try {
      const res = await fetch(`${apiRoute}/comments?depth=1`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: normalizeIdForPayload(taskId),
          parentComment: normalizeIdForPayload(comment.id),
          content: replyContent,
        }),
      })

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          errors?: Array<{ message?: string }>
          message?: string
        }
        throw new Error(errBody?.errors?.[0]?.message || errBody?.message || 'Unable to post reply')
      }

      const data = (await res.json()) as { doc?: CommentRecord }
      if (data.doc) {
        onLocalPrependReply(data.doc)
      } else {
        await onCommentsMutated()
      }

      setReplyContent(null)
      setIsReplying(false)
      setCollapsed(false)
      toast.success('Reply posted')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to post reply'
      setActionError(message)
      toast.error(message)
    } finally {
      setIsSubmittingReply(false)
    }
  }

  const handleSaveEdit = async () => {
    if (!editContent || isSavingEdit) return

    setIsSavingEdit(true)
    setActionError(null)
    try {
      const res = await fetch(`${apiRoute}/comments/${comment.id}?depth=1`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: editContent,
        }),
      })

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          errors?: Array<{ message?: string }>
          message?: string
        }
        throw new Error(errBody?.errors?.[0]?.message || errBody?.message || 'Unable to update comment')
      }

      const data = (await res.json()) as { doc?: CommentRecord }
      if (data.doc) {
        onLocalPatch(data.doc)
      } else {
        await onCommentsMutated()
      }

      setIsEditing(false)
      toast.success('Comment updated')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to update comment'
      setActionError(message)
      toast.error(message)
    } finally {
      setIsSavingEdit(false)
    }
  }

  const handleDelete = async () => {
    if (isDeleting) return
    setIsDeleting(true)
    setActionError(null)
    try {
      const res = await fetch(`${apiRoute}/comments/${comment.id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          errors?: Array<{ message?: string }>
          message?: string
        }
        throw new Error(errBody?.errors?.[0]?.message || errBody?.message || 'Unable to delete comment')
      }

      toast.success('Comment deleted')
      await onCommentsMutated()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to delete comment'
      setActionError(message)
      toast.error(message)
    } finally {
      setIsDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="box-border rounded-lg border border-solid border-border bg-background p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground"
            >
              {authorInitial}
            </span>
            <span className="truncate text-[12.5px] font-semibold text-foreground">
              {authorName}
            </span>
            <span className="text-[11px] text-muted-foreground" title={comment.createdAt}>
              {formatRelativeTime(comment.createdAt)}
            </span>
            {comment.isEdited && (
              <Badge className="px-1.5 py-0 text-[9.5px] font-medium normal-case" variant="secondary">
                edited
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1">
            {canCreate && !isEditing && (
              <Button
                className="h-6 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setActionError(null)
                  setIsReplying((prev) => !prev)
                }}
                size="xs"
                type="button"
                variant="ghost"
              >
                <Reply className="h-3 w-3" />
                <span>Reply</span>
              </Button>
            )}

            {canModify && !isEditing && (
              <Button
                aria-label="Edit comment"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setActionError(null)
                  setEditContent(comment.content ?? null)
                  setIsEditing(true)
                  setIsReplying(false)
                }}
                size="icon-xs"
                title="Edit comment"
                type="button"
                variant="ghost"
              >
                <Pencil className="h-3 w-3" />
              </Button>
            )}

            {canModify && !confirmDelete && !isEditing && (
              <Button
                aria-label="Delete comment"
                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                onClick={() => {
                  setActionError(null)
                  setConfirmDelete(true)
                }}
                size="icon-xs"
                title="Delete comment"
                type="button"
                variant="ghost"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>

        {confirmDelete && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-solid border-destructive/30 bg-destructive/10 px-2.5 py-1.5">
            <span className="text-[11.5px] text-destructive">Delete this comment?</span>
            <div className="flex items-center gap-1.5">
              <Button
                disabled={isDeleting}
                onClick={() => void handleDelete()}
                size="xs"
                type="button"
                variant="destructive"
              >
                {isDeleting ? 'Deleting...' : 'Confirm'}
              </Button>
              <Button
                disabled={isDeleting}
                onClick={() => setConfirmDelete(false)}
                size="xs"
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {isEditing ? (
          <div className="flex flex-col gap-2">
            <QuickRichTextInput
              ariaLabel="Edit comment"
              disabled={isSavingEdit}
              initialValue={comment.content ?? null}
              key={`edit-${comment.id}-${comment.updatedAt}`}
              onChange={setEditContent}
              placeholder="Edit your comment..."
            />
            <div className="flex items-center gap-1.5">
              <Button
                disabled={isSavingEdit || !editContent}
                onClick={() => void handleSaveEdit()}
                size="xs"
                type="button"
              >
                <Check className="h-3 w-3" />
                <span>{isSavingEdit ? 'Saving...' : 'Save'}</span>
              </Button>
              <Button
                disabled={isSavingEdit}
                onClick={() => {
                  setIsEditing(false)
                  setActionError(null)
                }}
                size="xs"
                type="button"
                variant="outline"
              >
                <X className="h-3 w-3" />
                <span>Cancel</span>
              </Button>
            </div>
          </div>
        ) : (
          <CommentRichContent content={comment.content} />
        )}

        {actionError && (
          <div
            className="mt-2 rounded-sm bg-destructive/10 px-2 py-1 text-[11.5px] text-destructive"
            role="alert"
          >
            {actionError}
          </div>
        )}

        {isReplying && (
          <div className="mt-3 flex flex-col gap-2 border-0 border-t border-solid border-border pt-3">
            <QuickRichTextInput
              ariaLabel={`Reply to ${authorName}`}
              disabled={isSubmittingReply}
              key={`reply-${comment.id}`}
              onChange={setReplyContent}
              placeholder={`Reply to ${authorName} (supports @mentions)...`}
            />
            <div className="flex items-center gap-1.5">
              <Button
                disabled={isSubmittingReply || !replyContent}
                onClick={() => void handleSubmitReply()}
                size="xs"
                type="button"
              >
                {isSubmittingReply ? 'Replying...' : 'Post Reply'}
              </Button>
              <Button
                disabled={isSubmittingReply}
                onClick={() => {
                  setIsReplying(false)
                  setReplyContent(null)
                  setActionError(null)
                }}
                size="xs"
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {replies.length > 0 && (
          <div className="mt-2 pt-1">
            <Button
              className="h-6 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() => setCollapsed((prev) => !prev)}
              size="xs"
              type="button"
              variant="ghost"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              <span>
                {collapsed ? 'Show' : 'Hide'} {totalNestedReplies}{' '}
                {totalNestedReplies === 1 ? 'reply' : 'replies'}
              </span>
            </Button>
          </div>
        )}
      </div>

      {replies.length > 0 && !collapsed && (
        <div
          className={cn(
            'flex flex-col gap-2 border-0 border-l-2 border-solid border-border',
            depth < 4 ? 'ml-3.5 pl-3.5' : 'ml-1.5 pl-2.5'
          )}
        >
          {replies.map((child) => (
            <CommentThreadItem
              apiRoute={apiRoute}
              canAdminAll={canAdminAll}
              canCreate={canCreate}
              currentUserId={currentUserId}
              depth={depth + 1}
              key={String(child.comment.id)}
              node={child}
              onCommentsMutated={onCommentsMutated}
              onLocalPatch={onLocalPatch}
              onLocalPrependReply={onLocalPrependReply}
              taskId={taskId}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function TaskCommentsSection(): React.ReactElement {
  const { id: taskId } = useDocumentInfo()
  const { permissions, user } = useAuth()
  const {
    config: {
      routes: { api: apiRoute = '/api' },
    },
  } = useConfig()

  const [comments, setComments] = useState<CommentRecord[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(taskId))
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [newCommentContent, setNewCommentContent] = useState<Record<string, unknown> | null>(null)
  const [composerVersion, setComposerVersion] = useState<number>(0)
  const [isPosting, setIsPosting] = useState<boolean>(false)
  const [postError, setPostError] = useState<string | null>(null)

  const commentCreatePerm = permissions?.collections?.comments?.create as
    | { permission?: boolean }
    | boolean
    | undefined
  const canCreate = Boolean(
    commentCreatePerm === true ||
      (typeof commentCreatePerm === 'object' && commentCreatePerm?.permission)
  )
  const commentUpdatePerm = permissions?.collections?.comments?.update as
    | { permission?: boolean; where?: unknown }
    | boolean
    | undefined
  const canAdminAll = Boolean(
    commentUpdatePerm === true ||
      (typeof commentUpdatePerm === 'object' && commentUpdatePerm?.permission && !commentUpdatePerm.where)
  )

  const fetchComments = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!taskId) return
      if (options?.silent) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }
      setLoadError(null)

      try {
        const params = new URLSearchParams({
          sort: 'createdAt',
          limit: '200',
          depth: '1',
        })
        params.set('where[task][equals]', String(taskId))

        const res = await fetch(`${apiRoute}/comments?${params.toString()}`, {
          credentials: 'include',
        })
        if (!res.ok) {
          throw new Error('Failed to load task comments')
        }
        const data = (await res.json()) as { docs?: CommentRecord[] }
        setComments(Array.isArray(data.docs) ? data.docs : [])
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load comments')
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
    },
    [apiRoute, taskId]
  )

  useEffect(() => {
    if (!taskId) return
    let active = true
    const params = new URLSearchParams({
      sort: 'createdAt',
      limit: '200',
      depth: '1',
    })
    params.set('where[task][equals]', String(taskId))

    fetch(`${apiRoute}/comments?${params.toString()}`, {
      credentials: 'include',
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load task comments')
        return res.json() as Promise<{ docs?: CommentRecord[] }>
      })
      .then((data) => {
        if (!active) return
        setComments(Array.isArray(data.docs) ? data.docs : [])
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Unable to load comments')
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [apiRoute, taskId])

  const threadRoots = useMemo(() => buildCommentTree(comments), [comments])

  const handleLocalPatch = useCallback((updated: CommentRecord) => {
    setComments((prev) =>
      prev.map((item) => (String(item.id) === String(updated.id) ? updated : item))
    )
  }, [])

  const handleLocalAppend = useCallback((created: CommentRecord) => {
    setComments((prev) => {
      if (prev.some((item) => String(item.id) === String(created.id))) return prev
      return [...prev, created]
    })
  }, [])

  const handleCreateComment = async () => {
    if (!taskId || !newCommentContent || isPosting) return

    setIsPosting(true)
    setPostError(null)

    try {
      const res = await fetch(`${apiRoute}/comments?depth=1`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: normalizeIdForPayload(taskId),
          content: newCommentContent,
        }),
      })

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          errors?: Array<{ message?: string }>
          message?: string
        }
        throw new Error(errBody?.errors?.[0]?.message || errBody?.message || 'Unable to post comment')
      }

      const data = (await res.json()) as { doc?: CommentRecord }
      if (data.doc) {
        handleLocalAppend(data.doc)
      } else {
        await fetchComments({ silent: true })
      }

      setNewCommentContent(null)
      setComposerVersion((v) => v + 1)
      toast.success('Comment posted')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to post comment'
      setPostError(message)
      toast.error(message)
    } finally {
      setIsPosting(false)
    }
  }

  if (!taskId) {
    return (
      <section className="box-border mt-6 rounded-lg border border-dashed border-border bg-muted/40 p-4">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
          <MessageSquare className="h-4 w-4 text-muted-foreground" />
          <span>Comments</span>
        </div>
        <p className="m-0 mt-1 text-[12.5px] text-muted-foreground">
          Save this task first to view and post comments.
        </p>
      </section>
    )
  }

  return (
    <section
      aria-label="Task comments"
      className="box-border mt-6 flex flex-col gap-3.5 rounded-lg border border-solid border-border bg-card p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-foreground" />
          <h3 className="m-0 text-[15px] font-semibold leading-tight text-foreground">Comments</h3>
          <Badge className="px-1.5 py-0.5 text-[10.5px] leading-none" variant="secondary">
            {comments.length}
          </Badge>
        </div>

        <Button
          aria-label="Refresh comments"
          className="text-muted-foreground hover:text-foreground"
          disabled={isLoading || isRefreshing}
          onClick={() => void fetchComments({ silent: true })}
          size="xs"
          type="button"
          variant="ghost"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', (isLoading || isRefreshing) && 'animate-spin')} />
          <span>Refresh</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="rounded-md border border-solid border-border bg-card px-3 py-6 text-center text-[12.5px] text-muted-foreground">
          Loading comments...
        </div>
      ) : loadError ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-solid border-destructive/30 bg-destructive/10 px-3 py-2.5"
          role="alert"
        >
          <span className="text-[12.5px] text-destructive">{loadError}</span>
          <Button
            onClick={() => void fetchComments()}
            size="xs"
            type="button"
            variant="outline"
          >
            Retry
          </Button>
        </div>
      ) : threadRoots.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card px-3 py-6 text-center text-[12.5px] text-muted-foreground">
          No comments yet. Start the discussion below.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {threadRoots.map((node) => (
            <CommentThreadItem
              apiRoute={apiRoute}
              canAdminAll={canAdminAll}
              canCreate={canCreate}
              currentUserId={user?.id}
              depth={0}
              key={String(node.comment.id)}
              node={node}
              onCommentsMutated={() => fetchComments({ silent: true })}
              onLocalPatch={handleLocalPatch}
              onLocalPrependReply={handleLocalAppend}
              taskId={taskId}
            />
          ))}
        </div>
      )}

      {canCreate && (
        <div className="flex flex-col gap-2.5 border-0 border-t border-solid border-border pt-3.5">
          <QuickRichTextInput
            ariaLabel="Add a comment"
            disabled={isPosting}
            key={`new-comment-${composerVersion}`}
            onChange={setNewCommentContent}
            placeholder="Write a comment (supports formatting and @mentions)..."
          />

          {postError && (
            <div
              className="rounded-sm bg-destructive/10 px-2 py-1 text-[11.5px] text-destructive"
              role="alert"
            >
              {postError}
            </div>
          )}

          <div className="flex items-center justify-end">
            <Button
              disabled={isPosting || !newCommentContent}
              onClick={() => void handleCreateComment()}
              size="sm"
              type="button"
            >
              {isPosting ? 'Posting...' : 'Post Comment'}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
