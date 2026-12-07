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
import { Bold, Italic, Strikethrough, Underline } from 'lucide-react'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { MentionsPlugin } from '@/features/mentions/client/MentionsPlugin'
import '@/features/mentions/client/mentions.scss'
import { MentionNode } from '@/features/mentions/nodes/MentionNode'
import { cn } from '@/lib/utils'

interface QuickRichTextInputProps {
  ariaLabel?: string
  className?: string
  disabled?: boolean
  initialValue?: Record<string, unknown> | null
  onChange: (value: Record<string, unknown> | null) => void
  placeholder?: string
}

const FORMAT_BUTTONS: Array<{
  format: TextFormatType
  icon: React.ComponentType<{ className?: string }>
  title: string
}> = [
  { format: 'bold', icon: Bold, title: 'Bold' },
  { format: 'italic', icon: Italic, title: 'Italic' },
  { format: 'underline', icon: Underline, title: 'Underline' },
  { format: 'strikethrough', icon: Strikethrough, title: 'Strikethrough' },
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
    <div
      aria-label="Rich text formatting"
      className="box-border flex items-center gap-0.5 rounded-t-md border-0 border-b border-solid border-border bg-muted/60 px-2 py-1.5"
      role="toolbar"
    >
      {FORMAT_BUTTONS.map((btn) => {
        const isActive = Boolean(activeFormats[btn.format])
        const Icon = btn.icon
        return (
          <Button
            aria-label={btn.title}
            aria-pressed={isActive}
            className={cn('h-6 w-6 p-0', isActive && 'bg-accent text-accent-foreground')}
            disabled={disabled}
            key={btn.format}
            onClick={() => {
              editor.dispatchCommand(FORMAT_TEXT_COMMAND, btn.format)
            }}
            onMouseDown={(e) => {
              e.preventDefault()
            }}
            size="icon-xs"
            title={btn.title}
            type="button"
            variant={isActive ? 'secondary' : 'ghost'}
          >
            <Icon className="h-3.5 w-3.5" />
          </Button>
        )
      })}
      <span className="ml-auto text-[10px] text-muted-foreground">@ to mention</span>
    </div>
  )
}

export function QuickRichTextInput({
  ariaLabel = 'Task description',
  className,
  disabled = false,
  initialValue = null,
  onChange,
  placeholder = 'Description (supports formatting and @mentions)...',
}: QuickRichTextInputProps): React.ReactElement {
  const initialConfig = useMemo(
    () => ({
      namespace: 'TaskQuickAddRichText',
      nodes: [MentionNode],
      editorState: initialValue ? JSON.stringify(initialValue) : undefined,
      theme: {
        paragraph: 'm-0',
        text: {
          bold: 'font-bold',
          italic: 'italic',
          underline: 'underline',
          strikethrough: 'line-through',
        },
      },
      onError: (err: Error) => {
        console.error('QuickRichTextInput Lexical error:', err)
      },
    }),
    [initialValue]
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
      className={cn(
        'box-border flex flex-col rounded-md border border-solid border-input bg-background shadow-xs transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring',
        disabled && 'pointer-events-none opacity-60',
        className
      )}
    >
      <LexicalComposer initialConfig={initialConfig}>
        <QuickToolbarPlugin disabled={disabled} />
        <div className="relative">
          <RichTextPlugin
            ErrorBoundary={LexicalErrorBoundary}
            contentEditable={
              <ContentEditable
                aria-label={ariaLabel}
                className="box-border min-h-[72px] max-h-[160px] overflow-y-auto px-3 py-2 text-[13px] leading-[1.45] text-foreground outline-none"
              />
            }
            placeholder={
              <div className="pointer-events-none absolute top-2 left-3 right-3 select-none text-[12.5px] leading-[1.45] text-muted-foreground">
                {placeholder}
              </div>
            }
          />
          <HistoryPlugin />
          <OnChangePlugin ignoreSelectionChange onChange={handleEditorChange} />
          <MentionsPlugin />
        </div>
      </LexicalComposer>
    </div>
  )
}
