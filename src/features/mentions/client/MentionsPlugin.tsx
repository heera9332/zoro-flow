'use client'

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext.js'
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin.js'
import { $createTextNode, type TextNode } from 'lexical'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as ReactDOM from 'react-dom'
import { $createMentionNode } from '../nodes/MentionNode'

export class MentionOption extends MenuOption {
  id: string | number
  name: string
  email?: string

  constructor(id: string | number, name: string, email?: string) {
    super(String(id))
    this.id = id
    this.name = name
    this.email = email
  }
}

interface UserRecord {
  id: string | number
  displayName?: string
  email: string
}

/**
 * Fetch mention-compatible users with fallback.
 * Primary: /api/users/mention-search?query=...
 * Secondary: /api/users with where clause
 */
async function fetchMentionUsers(
  query: string,
  signal?: AbortSignal
): Promise<UserRecord[]> {
  const trimmed = query.trim()
  try {
    const url = trimmed
      ? `/api/users/mention-search?query=${encodeURIComponent(trimmed)}`
      : `/api/users/mention-search`
    const res = await fetch(url, { signal })
    if (res.ok) {
      const data = await res.json()
      const list = data?.docs || data?.users
      if (Array.isArray(list)) return list
    }
  } catch (err: unknown) {
    if ((err as Error)?.name === 'AbortError') throw err
  }

  // Fallback to standard Payload REST endpoint if custom endpoint is unavailable
  try {
    let url = '/api/users?depth=0&limit=20'
    if (trimmed) {
      const where = {
        or: [
          { displayName: { contains: trimmed } },
          { email: { contains: trimmed } },
        ],
      }
      url = `/api/users?depth=0&limit=15&where=${encodeURIComponent(JSON.stringify(where))}`
    }
    const res = await fetch(url, { signal })
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data?.docs)) return data.docs
    }
  } catch (err: unknown) {
    if ((err as Error)?.name === 'AbortError') throw err
  }

  return []
}

export function MentionsPlugin(): React.ReactElement | null {
  const [editor] = useLexicalComposerContext()
  const [queryString, setQueryString] = useState<string | null>(null)
  const [initialUsers, setInitialUsers] = useState<UserRecord[]>([])
  const [searchResults, setSearchResults] = useState<UserRecord[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  // 1. Fetch initial users list on mount for immediate availability
  useEffect(() => {
    let isMounted = true
    async function loadInitial() {
      try {
        const users = await fetchMentionUsers('')
        if (isMounted && users.length) {
          setInitialUsers(users)
        }
      } catch {
        // Silently ignore in non-browser or test context
      }
    }
    void loadInitial()
    return () => {
      isMounted = false
    }
  }, [])

  // 2. Debounced search effect when user types after '@'
  useEffect(() => {
    if (queryString === null) {
      setIsLoading(false)
      return
    }

    const trimmed = queryString.trim()

    // If query is empty, no server search needed (initialUsers covers it)
    if (!trimmed) {
      setSearchResults([])
      setIsLoading(false)
      return
    }

    setIsLoading(true)

    // Debounce 250ms
    const timer = setTimeout(() => {
      abortControllerRef.current?.abort()
      const controller = new AbortController()
      abortControllerRef.current = controller

      fetchMentionUsers(trimmed, controller.signal)
        .then((results) => {
          setSearchResults(results)
          setIsLoading(false)
        })
        .catch((err: unknown) => {
          if ((err as Error)?.name !== 'AbortError') {
            setIsLoading(false)
          }
        })
    }, 250)

    return () => {
      clearTimeout(timer)
    }
  }, [queryString])

  // Trigger matches when typing '@' followed by non-punctuation characters
  const checkForTriggerMatch = useBasicTypeaheadTriggerMatch('@', {
    minLength: 0,
  })

  // 3. Memoized options: combine server results with instant local filtering
  const options = useMemo(() => {
    const q = queryString ? queryString.toLowerCase().trim() : ''
    const pool = new Map<string | number, UserRecord>()

    // Priority 1: Add server search results
    for (const u of searchResults) {
      pool.set(u.id, u)
    }

    // Priority 2: Add locally matched initial users (zero-latency feedback)
    for (const u of initialUsers) {
      if (!pool.has(u.id)) {
        if (!q) {
          pool.set(u.id, u)
        } else {
          const nameMatch = u.displayName?.toLowerCase().includes(q)
          const emailMatch = u.email.toLowerCase().includes(q)
          if (nameMatch || emailMatch) {
            pool.set(u.id, u)
          }
        }
      }
    }

    return Array.from(pool.values())
      .slice(0, 8)
      .map((u) => {
        const label = u.displayName || u.email.split('@')[0]
        return new MentionOption(u.id, label, u.email)
      })
  }, [searchResults, initialUsers, queryString])

  const onSelectOption = useCallback(
    (
      selectedOption: MentionOption,
      nodeToReplace: TextNode | null,
      closeMenu: () => void
    ) => {
      editor.update(() => {
        const mentionNode = $createMentionNode(selectedOption.id, selectedOption.name)
        if (nodeToReplace) {
          nodeToReplace.replace(mentionNode)
        }
        const spaceNode = $createTextNode(' ')
        mentionNode.insertAfter(spaceNode)
        spaceNode.select()
        closeMenu()
      })
    },
    [editor]
  )

  return (
    <LexicalTypeaheadMenuPlugin<MentionOption>
      onQueryChange={setQueryString}
      onSelectOption={onSelectOption}
      triggerFn={checkForTriggerMatch}
      options={options}
      menuRenderFn={(
        anchorElementRef,
        { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }
      ) => {
        if (!anchorElementRef.current || (options.length === 0 && !isLoading && !queryString)) {
          return null
        }

        return ReactDOM.createPortal(
          <div
            className="mention-typeahead-popup"
            style={{
              backgroundColor: 'var(--theme-elevation-50, #ffffff)',
              border: '1px solid var(--theme-elevation-200, #cbd5e1)',
              borderRadius: '8px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
              padding: '4px',
              minWidth: '240px',
              maxWidth: '340px',
              maxHeight: '260px',
              overflowY: 'auto',
              zIndex: 99999,
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--theme-elevation-400, #94a3b8)',
                padding: '4px 8px 6px 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>Mention User</span>
              {isLoading && (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 500,
                    textTransform: 'none',
                    color: 'var(--theme-primary-500, #3b82f6)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  Searching...
                </span>
              )}
            </div>

            {options.length === 0 ? (
              <div
                style={{
                  padding: '12px 8px',
                  textAlign: 'center',
                  fontSize: '12px',
                  color: 'var(--theme-elevation-500, #64748b)',
                }}
              >
                {isLoading ? 'Searching users...' : 'No users found'}
              </div>
            ) : (
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {options.map((option, i) => {
                  const isSelected = selectedIndex === i
                  return (
                    <li
                      key={option.key}
                      tabIndex={-1}
                      ref={option.setRefElement}
                      role="option"
                      aria-selected={isSelected}
                      style={{
                        padding: '6px 8px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: isSelected
                          ? 'var(--theme-elevation-150, #f1f5f9)'
                          : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        transition: 'background-color 0.1s ease',
                      }}
                      onClick={() => {
                        setHighlightedIndex(i)
                        selectOptionAndCleanUp(option)
                      }}
                      onMouseEnter={() => {
                        setHighlightedIndex(i)
                      }}
                    >
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--theme-primary-500, #3b82f6)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {option.name.charAt(0).toUpperCase()}
                      </span>
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: '13px',
                            color: 'var(--theme-elevation-800, #1e293b)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          @{option.name}
                        </span>
                        {option.email && (
                          <span
                            style={{
                              fontSize: '11px',
                              color: 'var(--theme-elevation-500, #64748b)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {option.email}
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>,
          anchorElementRef.current
        )
      }}
    />
  )
}
