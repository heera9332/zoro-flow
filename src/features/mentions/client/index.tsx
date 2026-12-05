'use client'

import {
  createClientFeature,
  slashMenuBasicGroupWithItems,
  toolbarFeatureButtonsGroupWithItems,
} from '@payloadcms/richtext-lexical/client'
import { $getSelection, $isRangeSelection, type LexicalEditor } from 'lexical'
import React from 'react'
import { MentionNode } from '../nodes/MentionNode'
import { MentionsPlugin } from './MentionsPlugin'
import './mentions.scss'

export const AtIcon = () => (
  <svg
    aria-hidden="true"
    className="icon"
    fill="none"
    height="20"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="1.75"
    viewBox="0 0 24 24"
    width="20"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
  </svg>
)

function insertMentionTrigger(editor: LexicalEditor) {
  editor.focus(() => {
    editor.update(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return

      const anchor = selection.anchor
      const textBefore =
        anchor.type === 'text' ? anchor.getNode().getTextContent().slice(0, anchor.offset) : ''
      const needsLeadingSpace =
        textBefore.length > 0 && !/[\s(]$/.test(textBefore)

      selection.insertText(needsLeadingSpace ? ' @' : '@')
    })
  })
}

export const MentionsFeatureClient = createClientFeature({
  nodes: [MentionNode],
  plugins: [
    {
      Component: MentionsPlugin,
      position: 'normal',
    },
  ],
  slashMenu: {
    groups: [
      slashMenuBasicGroupWithItems([
        {
          key: 'mention',
          keywords: ['mention', 'user', '@', 'tag'],
          label: 'Mention User',
          Icon: AtIcon,
          onSelect: ({ editor }) => {
            insertMentionTrigger(editor)
          },
        },
      ]),
    ],
  },
  toolbarFixed: {
    groups: [
      toolbarFeatureButtonsGroupWithItems([
        {
          ChildComponent: AtIcon,
          key: 'mention',
          label: 'Mention User (@)',
          onSelect: ({ editor }) => {
            insertMentionTrigger(editor)
          },
          order: 1,
        },
      ]),
    ],
  },
})
