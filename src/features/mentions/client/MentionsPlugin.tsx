'use client'

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext.js'
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin.js'
import { $createTextNode, type TextNode } from 'lexical'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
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

export function MentionsPlugin(): React.ReactElement | null {
  const [editor] = useLexicalComposerContext()
  const [queryString, setQueryString] = useState<string | null>(null)
  const [users, setUsers] = useState<UserRecord[]>([])

  // Fetch initial users from Payload REST API for quick autocomplete
  useEffect(() => {
    let isMounted = true
    async function loadUsers() {
      try {
        const res = await fetch('/api/users?depth=0&limit=50')
        if (!res.ok) return
        const data = await res.json()
        if (isMounted && data?.docs) {
          setUsers(data.docs)
        }
      } catch {
        // Silently ignore network errors in non-browser or test context
      }
    }
    void loadUsers()
    return () => {
      isMounted = false
    }
  }, [])

  // Trigger matches when typing '@' followed by non-punctuation characters
  const checkForTriggerMatch = useBasicTypeaheadTriggerMatch('@', {
    minLength: 0,
  })

  // Filter matching users
  const options = useMemo(() => {
    const q = queryString ? queryString.toLowerCase().trim() : ''
    return users
      .filter((u) => {
        if (!q) return true
        const nameMatch = u.displayName?.toLowerCase().includes(q)
        const emailMatch = u.email.toLowerCase().includes(q)
        return Boolean(nameMatch || emailMatch)
      })
      .slice(0, 8)
      .map((u) => {
        const label = u.displayName || u.email.split('@')[0]
        return new MentionOption(u.id, label, u.email)
      })
  }, [users, queryString])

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
        if (!anchorElementRef.current || !options.length) {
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
              minWidth: '220px',
              maxWidth: '320px',
              maxHeight: '240px',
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
              }}
            >
              Mention User
            </div>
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
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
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
          </div>,
          anchorElementRef.current
        )
      }}
    />
  )
}
