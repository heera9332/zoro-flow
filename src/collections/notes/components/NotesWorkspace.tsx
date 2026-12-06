'use client'

import { Link, useAuth, useConfig } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useState } from 'react'

interface FolderNode {
  id: number | string
  name: string
  description: string | null
  color: string | null
  parentId: number | string | null
  children: FolderNode[]
}

interface UserRef {
  id: number | string
  email?: string
  displayName?: string | null
}

interface FolderRef {
  id: number | string
  name?: string
}

interface NoteItem {
  id: number | string
  title: string
  visibility: 'private' | 'shared'
  pinned?: boolean | null
  owner: number | string | UserRef
  folder?: number | string | FolderRef | null
  sharedWith?: Array<number | string | UserRef> | null
  sharedWithEdit?: Array<number | string | UserRef> | null
  updatedAt: string
}

interface CandidateUser {
  id: number | string
  displayName: string
  email: string
}

type ScopeFilter = 'all' | 'mine' | 'private' | 'shared-with-me' | 'folder'

function getEntityId(val: unknown): string {
  if (val && typeof val === 'object' && 'id' in val) {
    return String((val as { id: string | number }).id)
  }
  if (typeof val === 'string' || typeof val === 'number') {
    return String(val)
  }
  return ''
}

function getUserLabel(val: unknown): string {
  if (val && typeof val === 'object') {
    const u = val as UserRef
    return u.displayName || u.email || `User #${u.id}`
  }
  return `User #${String(val)}`
}

export const NotesWorkspace: React.FC<{ newDocumentURL: string }> = ({ newDocumentURL }) => {
  const { user } = useAuth()
  const { config } = useConfig()

  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = config?.routes?.admin || '/admin'

  const [scope, setScope] = useState<ScopeFilter>('all')
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const [tree, setTree] = useState<FolderNode[]>([])
  const [notes, setNotes] = useState<NoteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({})

  // Folder creation inline state
  const [creatingFolderParentId, setCreatingFolderParentId] = useState<string | null | undefined>(
    undefined,
  )
  const [newFolderName, setNewFolderName] = useState('')
  const [folderBusy, setFolderBusy] = useState(false)

  // Quick note creation inside current folder
  const [newNoteTitle, setNewNoteTitle] = useState('')
  const [noteBusy, setNoteBusy] = useState(false)

  // Share modal state
  const [sharingNote, setSharingNote] = useState<NoteItem | null>(null)
  const [shareVisibility, setShareVisibility] = useState<'private' | 'shared'>('private')
  const [shareViewIds, setShareViewIds] = useState<string[]>([])
  const [shareEditIds, setShareEditIds] = useState<string[]>([])
  const [candidates, setCandidates] = useState<CandidateUser[]>([])
  const [shareSaving, setShareSaving] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 220)
    return () => clearTimeout(timer)
  }, [search])

  const fetchWorkspaceData = useCallback(async () => {
    const params = new URLSearchParams({ scope })
    if (scope === 'folder' && selectedFolderId) {
      params.set('folderId', selectedFolderId)
    }
    if (debouncedSearch) {
      params.set('search', debouncedSearch)
    }

    const res = await fetch(
      formatAdminURL({ apiRoute, path: `/notes/workspace?${params.toString()}` }),
      { credentials: 'include' },
    )
    if (!res.ok) {
      throw new Error('Failed to load notes workspace.')
    }
    return (await res.json()) as { tree?: FolderNode[]; notes?: NoteItem[] }
  }, [apiRoute, debouncedSearch, scope, selectedFolderId])

  const loadWorkspace = useCallback(async () => {
    try {
      const data = await fetchWorkspaceData()
      setTree(data.tree || [])
      setNotes(data.notes || [])
      setError(null)
    } catch {
      setError('Failed to load notes workspace.')
    } finally {
      setLoading(false)
    }
  }, [fetchWorkspaceData])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        const data = await fetchWorkspaceData()
        if (!cancelled) {
          setTree(data.tree || [])
          setNotes(data.notes || [])
          setError(null)
        }
      } catch {
        if (!cancelled) {
          setError('Failed to load notes workspace.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void run()

    return () => {
      cancelled = true
    }
  }, [fetchWorkspaceData])

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFolderName.trim()) return

    setFolderBusy(true)
    setError(null)
    try {
      const parentId =
        creatingFolderParentId && creatingFolderParentId !== 'root'
          ? Number.isNaN(Number(creatingFolderParentId))
            ? creatingFolderParentId
            : Number(creatingFolderParentId)
          : undefined

      const res = await fetch(formatAdminURL({ apiRoute, path: '/note-folders' }), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFolderName.trim(),
          parent: parentId,
        }),
      })

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { message?: string; error?: string }
        setError(errJson.message || errJson.error || 'Could not create folder.')
        return
      }

      setNewFolderName('')
      setCreatingFolderParentId(undefined)
      if (parentId !== undefined) {
        setExpandedFolders((prev) => ({ ...prev, [String(parentId)]: true }))
      }
      await loadWorkspace()
    } catch {
      setError('Network error while creating folder.')
    } finally {
      setFolderBusy(false)
    }
  }

  const handleDeleteFolder = async (folderId: string | number, name: string) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete folder "${name}"? Any subfolders or notes inside will move up one level.`)
    ) {
      return
    }

    setError(null)
    try {
      const res = await fetch(formatAdminURL({ apiRoute, path: `/note-folders/${folderId}` }), {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) {
        setError('Unable to delete folder.')
        return
      }
      if (selectedFolderId === String(folderId)) {
        setScope('all')
        setSelectedFolderId(null)
      }
      await loadWorkspace()
    } catch {
      setError('Network error while deleting folder.')
    }
  }

  const handleQuickCreateNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNoteTitle.trim()) return

    setNoteBusy(true)
    setError(null)
    try {
      const folderVal =
        scope === 'folder' && selectedFolderId
          ? Number.isNaN(Number(selectedFolderId))
            ? selectedFolderId
            : Number(selectedFolderId)
          : undefined

      const res = await fetch(formatAdminURL({ apiRoute, path: '/notes' }), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newNoteTitle.trim(),
          visibility: 'private',
          folder: folderVal,
        }),
      })

      if (!res.ok) {
        setError('Could not create private note.')
        return
      }

      setNewNoteTitle('')
      await loadWorkspace()
    } catch {
      setError('Network error while creating note.')
    } finally {
      setNoteBusy(false)
    }
  }

  const openShareModal = async (note: NoteItem) => {
    setSharingNote(note)
    setShareVisibility(note.visibility)
    setShareViewIds((note.sharedWith || []).map(getEntityId).filter(Boolean))
    setShareEditIds((note.sharedWithEdit || []).map(getEntityId).filter(Boolean))

    if (candidates.length === 0) {
      try {
        const res = await fetch(
          formatAdminURL({ apiRoute, path: '/notes/share-candidates' }),
          { credentials: 'include' },
        )
        if (res.ok) {
          const data = (await res.json()) as { users?: CandidateUser[] }
          setCandidates(data.users || [])
        }
      } catch {
        // Ignore candidate load error
      }
    }
  }

  const toggleShareMember = (memberId: string, canEdit: boolean) => {
    const isViewing = shareViewIds.includes(memberId)
    const isEditing = shareEditIds.includes(memberId)

    if (!canEdit) {
      if (isViewing) {
        setShareViewIds(shareViewIds.filter((id) => id !== memberId))
        setShareEditIds(shareEditIds.filter((id) => id !== memberId))
      } else {
        setShareViewIds([...shareViewIds, memberId])
      }
    } else {
      if (isEditing) {
        setShareEditIds(shareEditIds.filter((id) => id !== memberId))
      } else {
        setShareEditIds([...shareEditIds, memberId])
        if (!isViewing) {
          setShareViewIds([...shareViewIds, memberId])
        }
      }
    }
  }

  const handleSaveSharing = async () => {
    if (!sharingNote) return
    setShareSaving(true)
    setError(null)

    try {
      const toIds = (vals: string[]) =>
        vals.map((v) => (Number.isNaN(Number(v)) ? v : Number(v)))

      const res = await fetch(
        formatAdminURL({ apiRoute, path: `/notes/${sharingNote.id}/share` }),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visibility: shareVisibility,
            sharedWith: toIds(shareViewIds),
            sharedWithEdit: toIds(shareEditIds),
          }),
        },
      )

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        setError(data.error || 'Failed to update sharing settings.')
        return
      }

      setSharingNote(null)
      await loadWorkspace()
    } catch {
      setError('Network error while saving sharing settings.')
    } finally {
      setShareSaving(false)
    }
  }

  const renderFolderNode = (node: FolderNode, depth = 0) => {
    const idStr = String(node.id)
    const isSelected = scope === 'folder' && selectedFolderId === idStr
    const hasChildren = node.children.length > 0
    const isExpanded = expandedFolders[idStr] ?? true

    return (
      <div className="notes-folder-node" key={idStr}>
        <div
          className={`notes-folder-node__row ${isSelected ? 'notes-folder-node__row--active' : ''}`}
          style={{ paddingLeft: `${8 + depth * 16}px` }}
        >
          {hasChildren ? (
            <button
              aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
              className="notes-folder-node__caret"
              onClick={() =>
                setExpandedFolders((prev) => ({ ...prev, [idStr]: !isExpanded }))
              }
              type="button"
            >
              {isExpanded ? '▾' : '▸'}
            </button>
          ) : (
            <span className="notes-folder-node__caret-spacer" />
          )}

          <button
            className="notes-folder-node__select"
            onClick={() => {
              setScope('folder')
              setSelectedFolderId(idStr)
            }}
            type="button"
          >
            <span
              className={`notes-folder-node__dot notes-folder-node__dot--${node.color || 'slate'}`}
            />
            <span className="notes-folder-node__name">{node.name}</span>
          </button>

          <div className="notes-folder-node__actions">
            <button
              aria-label={`Add subfolder inside ${node.name}`}
              onClick={() => {
                setCreatingFolderParentId(idStr)
                setNewFolderName('')
              }}
              title="New subfolder"
              type="button"
            >
              +
            </button>
            <button
              aria-label={`Delete folder ${node.name}`}
              onClick={() => void handleDeleteFolder(node.id, node.name)}
              title="Delete folder"
              type="button"
            >
              ×
            </button>
          </div>
        </div>

        {creatingFolderParentId === idStr && (
          <form
            className="notes-folder-inline-form"
            onSubmit={(e) => void handleCreateFolder(e)}
            style={{ paddingLeft: `${24 + depth * 16}px` }}
          >
            <input
              autoFocus
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Subfolder name..."
              type="text"
              value={newFolderName}
            />
            <button disabled={folderBusy} type="submit">
              Add
            </button>
            <button
              onClick={() => setCreatingFolderParentId(undefined)}
              type="button"
            >
              Cancel
            </button>
          </form>
        )}

        {hasChildren && isExpanded && (
          <div className="notes-folder-node__children">
            {node.children.map((child) => renderFolderNode(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="notes-workspace">
      <aside aria-label="Note Folders" className="notes-workspace__sidebar">
        <div className="notes-workspace__nav-group">
          <button
            className={`notes-workspace__nav-item ${scope === 'all' ? 'notes-workspace__nav-item--active' : ''}`}
            onClick={() => {
              setScope('all')
              setSelectedFolderId(null)
            }}
            type="button"
          >
            All Accessible Notes
          </button>
          <button
            className={`notes-workspace__nav-item ${scope === 'mine' ? 'notes-workspace__nav-item--active' : ''}`}
            onClick={() => {
              setScope('mine')
              setSelectedFolderId(null)
            }}
            type="button"
          >
            My Notes
          </button>
          <button
            className={`notes-workspace__nav-item ${scope === 'private' ? 'notes-workspace__nav-item--active' : ''}`}
            onClick={() => {
              setScope('private')
              setSelectedFolderId(null)
            }}
            type="button"
          >
            Private Only
          </button>
          <button
            className={`notes-workspace__nav-item ${scope === 'shared-with-me' ? 'notes-workspace__nav-item--active' : ''}`}
            onClick={() => {
              setScope('shared-with-me')
              setSelectedFolderId(null)
            }}
            type="button"
          >
            Shared with Me
          </button>
        </div>

        <div className="notes-workspace__folders-header">
          <span>Folders</span>
          <button
            onClick={() => {
              setCreatingFolderParentId('root')
              setNewFolderName('')
            }}
            type="button"
          >
            + New Folder
          </button>
        </div>

        {creatingFolderParentId === 'root' && (
          <form
            className="notes-folder-inline-form"
            onSubmit={(e) => void handleCreateFolder(e)}
          >
            <input
              autoFocus
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name..."
              type="text"
              value={newFolderName}
            />
            <button disabled={folderBusy} type="submit">
              Add
            </button>
            <button
              onClick={() => setCreatingFolderParentId(undefined)}
              type="button"
            >
              Cancel
            </button>
          </form>
        )}

        <div className="notes-workspace__tree">
          {tree.length === 0 ? (
            <p className="notes-workspace__muted">No folders yet. Create one to organize notes.</p>
          ) : (
            tree.map((node) => renderFolderNode(node, 0))
          )}
        </div>
      </aside>

      <section className="notes-workspace__main">
        <div className="notes-workspace__toolbar">
          <input
            aria-label="Search notes"
            className="notes-workspace__search"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes by title..."
            type="search"
            value={search}
          />

          <form
            className="notes-workspace__quick-note"
            onSubmit={(e) => void handleQuickCreateNote(e)}
          >
            <input
              aria-label="New private note title"
              onChange={(e) => setNewNoteTitle(e.target.value)}
              placeholder="Quick private note title..."
              type="text"
              value={newNoteTitle}
            />
            <button disabled={noteBusy || !newNoteTitle.trim()} type="submit">
              {noteBusy ? 'Creating...' : '+ Quick Private Note'}
            </button>
          </form>

          <Link className="notes-workspace__editor-link" href={newDocumentURL} prefetch={false}>
            Open Rich Editor
          </Link>
        </div>

        {error && (
          <div className="notes-workspace__error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="notes-workspace__muted">Loading notes...</p>
        ) : notes.length === 0 ? (
          <div className="notes-workspace__empty">
            <h4>No notes in this view</h4>
            <p>
              Notes are <strong>private by default</strong>. Create a note above or open the rich
              editor, and share selectively with platform members whenever needed.
            </p>
          </div>
        ) : (
          <div className="notes-workspace__grid">
            {notes.map((note) => {
              const ownerId = getEntityId(note.owner)
              const isOwner = Boolean(user?.id && ownerId === String(user.id))
              const folderName =
                note.folder && typeof note.folder === 'object' && 'name' in note.folder
                  ? note.folder.name
                  : null
              const sharedCount = Array.isArray(note.sharedWith) ? note.sharedWith.length : 0
              const editUrl = formatAdminURL({
                adminRoute,
                path: `/collections/notes/${note.id}`,
              })

              return (
                <article className="notes-card" key={String(note.id)}>
                  <div className="notes-card__top">
                    <Link className="notes-card__title" href={editUrl} prefetch={false}>
                      {note.pinned ? '📌 ' : ''}
                      {note.title}
                    </Link>
                    <span
                      className={`notes-card__badge notes-card__badge--${note.visibility}`}
                    >
                      {note.visibility === 'private'
                        ? 'Private'
                        : `Shared (${sharedCount})`}
                    </span>
                  </div>

                  <div className="notes-card__meta">
                    {folderName && (
                      <span className="notes-card__folder">📁 {folderName}</span>
                    )}
                    <span>
                      {isOwner ? 'Owned by you' : `Shared by ${getUserLabel(note.owner)}`}
                    </span>
                  </div>

                  <div className="notes-card__footer">
                    <span className="notes-card__date">
                      Updated{' '}
                      {new Date(note.updatedAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>

                    <div className="notes-card__actions">
                      {isOwner && (
                        <button
                          className="notes-card__btn"
                          onClick={() => void openShareModal(note)}
                          type="button"
                        >
                          Share
                        </button>
                      )}
                      <Link className="notes-card__btn" href={editUrl} prefetch={false}>
                        Open
                      </Link>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {sharingNote && (
        <div
          aria-modal="true"
          className="notes-share-modal__backdrop"
          role="dialog"
        >
          <div className="notes-share-modal">
            <div className="notes-share-modal__header">
              <h3>Share &ldquo;{sharingNote.title}&rdquo;</h3>
              <button onClick={() => setSharingNote(null)} type="button">
                ×
              </button>
            </div>

            <div className="notes-share-modal__visibility">
              <label>
                <input
                  checked={shareVisibility === 'private'}
                  name="note-visibility"
                  onChange={() => setShareVisibility('private')}
                  type="radio"
                />
                <span>
                  <strong>Private</strong> (only you can access this note)
                </span>
              </label>

              <label>
                <input
                  checked={shareVisibility === 'shared'}
                  name="note-visibility"
                  onChange={() => setShareVisibility('shared')}
                  type="radio"
                />
                <span>
                  <strong>Shared</strong> with selected platform members
                </span>
              </label>
            </div>

            {shareVisibility === 'shared' && (
              <div className="notes-share-modal__members">
                <div className="notes-share-modal__members-head">
                  <span>Platform Member</span>
                  <span>Access</span>
                </div>
                {candidates.length === 0 ? (
                  <p className="notes-workspace__muted">No other active platform members found.</p>
                ) : (
                  candidates.map((member) => {
                    const idStr = String(member.id)
                    const canView = shareViewIds.includes(idStr)
                    const canEdit = shareEditIds.includes(idStr)
                    return (
                      <div className="notes-share-modal__member-row" key={idStr}>
                        <div>
                          <div className="notes-share-modal__member-name">
                            {member.displayName || member.email}
                          </div>
                          <div className="notes-share-modal__member-email">{member.email}</div>
                        </div>
                        <div className="notes-share-modal__toggles">
                          <label>
                            <input
                              checked={canView}
                              onChange={() => toggleShareMember(idStr, false)}
                              type="checkbox"
                            />
                            <span>View</span>
                          </label>
                          <label>
                            <input
                              checked={canEdit}
                              onChange={() => toggleShareMember(idStr, true)}
                              type="checkbox"
                            />
                            <span>Edit</span>
                          </label>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            <div className="notes-share-modal__footer">
              <button onClick={() => setSharingNote(null)} type="button">
                Cancel
              </button>
              <button
                className="notes-share-modal__save"
                disabled={shareSaving}
                onClick={() => void handleSaveSharing()}
                type="button"
              >
                {shareSaving ? 'Saving...' : 'Save Sharing'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
