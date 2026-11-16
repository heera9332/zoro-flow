'use client'

import { createClientFeature, slashMenuBasicGroupWithItems } from '@payloadcms/richtext-lexical/client'
import { $getSelection, $isRangeSelection } from 'lexical'
import React from 'react'
import { MentionNode } from '../nodes/MentionNode'
import { MentionsPlugin } from './MentionsPlugin'

export const AtIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
  </svg>
)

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
            // Inserts '@' into the editor to immediately trigger the @-mention popup
            editor.update(() => {
              const selection = $getSelection()
              if ($isRangeSelection(selection)) {
                selection.insertText('@')
              }
            })
          },
        },
      ]),
    ],
  },
})
