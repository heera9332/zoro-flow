'use client'

import { LexicalComposer } from '@lexical/react/LexicalComposer.js'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext.js'
import { ContentEditable } from '@lexical/react/LexicalContentEditable.js'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary.js'
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin.js'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin.js'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin.js'
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
  type EditorState,
  type TextFormatType,
} from 'lexical'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { MentionsPlugin } from '@/features/mentions/client/MentionsPlugin'
import '@/features/mentions/client/mentions.scss'
import { MentionNode } from '@/features/mentions/nodes/MentionNode'

interface QuickRichTextInputProps {
  ariaLabel?: string
  disabled?: boolean
  onChange: (value: Record<string, unknown> | null) => void
  placeholder?: string
}

const FORMAT_BUTTONS: Array<{ format: TextFormatType; label: string; title: string }> = [
  { format: 'bold', label: 'B', title: 'Bold' },
  { format: 'italic', label: 'I', title: 'Italic' },
  { format: 'underline', label: 'U', title: 'Underline' },
  { format: 'strikethrough', label: 'S', title: 'Strikethrough' },
]

function QuickToolbarPlugin({ disabled }: { disabled?: boolean }) {
  const [editor] = useLexicalComposerContext()
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({})

  useEffect(() => {
    editor.setEditable(!disabled)
  }, [disabled, editor])

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection()
        if (!$isRangeSelection(selection)) {
          setActiveFormats({})
          return
        }
        setActiveFormats({
          bold: selection.hasFormat('bold'),
          italic: selection.hasFormat('italic'),
          underline: selection.hasFormat('underline'),
          strikethrough: selection.hasFormat('strikethrough'),
        })
      })
    })
  }, [editor])

  return (
    <div aria-label="Rich text formatting" className="task-kanban-richtext__toolbar" role="toolbar">
      {FORMAT_BUTTONS.map((btn) => {
        const isActive = Boolean(activeFormats[btn.format])
        return (
          <button
            aria-label={btn.title}
            aria-pressed={isActive}
            className={[
              'task-kanban-richtext__tool-btn',
              `task-kanban-richtext__tool-btn--${btn.format}`,
              isActive && 'task-kanban-richtext__tool-btn--active',
            ]
              .filter(Boolean)
              .join(' ')}
            disabled={disabled}
            key={btn.format}
            onClick={() => {
              editor.dispatchCommand(FORMAT_TEXT_COMMAND, btn.format)
            }}
            onMouseDown={(e) => {
              e.preventDefault()
            }}
            title={btn.title}
            type="button"
          >
            {btn.label}
          </button>
        )
      })}
      <span className="task-kanban-richtext__hint">@ to mention</span>
    </div>
  )
}

export function QuickRichTextInput({
  ariaLabel = 'Task description',
  disabled = false,
  onChange,
  placeholder = 'Description (supports formatting and @mentions)...',
}: QuickRichTextInputProps): React.ReactElement {
  const initialConfig = useMemo(
    () => ({
      namespace: 'TaskQuickAddRichText',
      nodes: [MentionNode],
      theme: {
        paragraph: 'task-kanban-richtext__paragraph',
        text: {
          bold: 'task-kanban-richtext__text--bold',
          italic: 'task-kanban-richtext__text--italic',
          underline: 'task-kanban-richtext__text--underline',
          strikethrough: 'task-kanban-richtext__text--strikethrough',
        },
      },
      onError: (err: Error) => {
        console.error('QuickRichTextInput Lexical error:', err)
      },
    }),
    []
  )

  const handleEditorChange = useCallback(
    (editorState: EditorState) => {
      const hasText = editorState.read(() => $getRoot().getTextContent().trim().length > 0)
      if (!hasText) {
        onChange(null)
        return
      }
      onChange(editorState.toJSON() as unknown as Record<string, unknown>)
    },
    [onChange]
  )

  return (
    <div
      className={[
        'task-kanban-richtext',
        disabled && 'task-kanban-richtext--disabled',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <LexicalComposer initialConfig={initialConfig}>
        <QuickToolbarPlugin disabled={disabled} />
        <div className="task-kanban-richtext__editor-wrap">
          <RichTextPlugin
            ErrorBoundary={LexicalErrorBoundary}
            contentEditable={
              <ContentEditable
                aria-label={ariaLabel}
                className="task-kanban-richtext__input"
              />
            }
            placeholder={<div className="task-kanban-richtext__placeholder">{placeholder}</div>}
          />
          <HistoryPlugin />
          <OnChangePlugin ignoreSelectionChange onChange={handleEditorChange} />
          <MentionsPlugin />
        </div>
      </LexicalComposer>
    </div>
  )
}
