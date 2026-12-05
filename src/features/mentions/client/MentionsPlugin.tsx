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

function matchesUserQuery(user: UserRecord, query: string): boolean {
  if (!query) return true
  const nameMatch = user.displayName?.toLowerCase().includes(query)
  const emailMatch = user.email.toLowerCase().includes(query)
  return Boolean(nameMatch || emailMatch)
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
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true)
  const [isSearching, setIsSearching] = useState<boolean>(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  // 1. Fetch initial users list on mount for immediate availability
  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    async function loadInitial() {
      try {
        const users = await fetchMentionUsers('', controller.signal)
        if (isMounted) {
          setInitialUsers(users)
        }
      } catch {
        // Silently ignore in non-browser or aborted context
      } finally {
        if (isMounted) {
          setIsInitialLoading(false)
        }
      }
    }

    void loadInitial()
    return () => {
      isMounted = false
      controller.abort()
    }
  }, [])

  const handleQueryChange = useCallback((nextQuery: string | null) => {
    setQueryString(nextQuery)
    if (!nextQuery?.trim()) {
      abortControllerRef.current?.abort()
      setIsSearching(false)
    }
  }, [])

  // 2. Debounced search effect when user types after '@'
  useEffect(() => {
    const trimmed = queryString?.trim() ?? ''

    if (!trimmed) {
      return
    }

    // Debounce 250ms
    const timer = setTimeout(() => {
      setIsSearching(true)
      abortControllerRef.current?.abort()
      const controller = new AbortController()
      abortControllerRef.current = controller

      fetchMentionUsers(trimmed, controller.signal)
        .then((results) => {
          setSearchResults(results)
          setIsSearching(false)
        })
        .catch((err: unknown) => {
          if ((err as Error)?.name !== 'AbortError') {
            setIsSearching(false)
          }
        })
    }, 250)

    return () => {
      clearTimeout(timer)
      abortControllerRef.current?.abort()
    }
  }, [queryString])

  // Trigger matches when typing '@' followed by non-punctuation characters
  const checkForTriggerMatch = useBasicTypeaheadTriggerMatch('@', {
    minLength: 0,
  })

  // 3. Memoized options: combine filtered server results with instant local filtering
  const options = useMemo(() => {
    const q = queryString ? queryString.toLowerCase().trim() : ''
    const pool = new Map<string | number, UserRecord>()

    if (q) {
      for (const u of searchResults) {
        if (matchesUserQuery(u, q)) {
          pool.set(u.id, u)
        }
      }
    }

    for (const u of initialUsers) {
      if (!pool.has(u.id) && matchesUserQuery(u, q)) {
        pool.set(u.id, u)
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

  const isLoading = isSearching || (isInitialLoading && queryString !== null)

  return (
    <LexicalTypeaheadMenuPlugin<MentionOption>
      anchorClassName="mention-typeahead-anchor"
      onQueryChange={handleQueryChange}
      onSelectOption={onSelectOption}
      triggerFn={checkForTriggerMatch}
      options={options}
      menuRenderFn={(
        anchorElementRef,
        { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }
      ) => {
        if (!anchorElementRef.current || queryString === null) {
          return null
        }

        return ReactDOM.createPortal(
          <div className="mention-typeahead-popup">
            <div className="mention-typeahead-popup__header">
              <span>Mention User</span>
              {isLoading && (
                <span className="mention-typeahead-popup__loading">Searching...</span>
              )}
            </div>

            {options.length === 0 ? (
              <div className="mention-typeahead-popup__empty">
                {isLoading ? 'Searching users...' : 'No users found'}
              </div>
            ) : (
              <ul
                aria-label="Mention user"
                className="mention-typeahead-popup__list"
                role="listbox"
              >
                {options.map((option, i) => {
                  const isSelected = selectedIndex === i
                  return (
                    <li key={option.key} role="presentation">
                      <button
                        aria-selected={isSelected}
                        className={
                          isSelected
                            ? 'mention-typeahead-popup__item mention-typeahead-popup__item--selected'
                            : 'mention-typeahead-popup__item'
                        }
                        onClick={() => {
                          setHighlightedIndex(i)
                          selectOptionAndCleanUp(option)
                        }}
                        onMouseDown={(e) => {
                          e.preventDefault()
                        }}
                        onMouseEnter={() => {
                          setHighlightedIndex(i)
                        }}
                        ref={option.setRefElement}
                        role="option"
                        tabIndex={-1}
                        type="button"
                      >
                        <span aria-hidden="true" className="mention-typeahead-popup__avatar">
                          {option.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="mention-typeahead-popup__meta">
                          <span className="mention-typeahead-popup__name">
                            @{option.name}
                          </span>
                          {option.email && (
                            <span className="mention-typeahead-popup__email">
                              {option.email}
                            </span>
                          )}
                        </div>
                      </button>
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
