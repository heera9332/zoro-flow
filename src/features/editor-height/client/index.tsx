'use client'

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext.js'
import { createClientFeature } from '@payloadcms/richtext-lexical/client'
import { useEffect } from 'react'
import type { EditorHeightFeatureProps } from '../server'

function normalizeHeight(value?: number | string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  return typeof value === 'number' ? `${value}px` : value
}

function EditorHeightPlugin({
  clientProps,
}: {
  clientProps?: EditorHeightFeatureProps
}): null {
  const [editor] = useLexicalComposerContext()
  const minHeight = normalizeHeight(clientProps?.minHeight)

  useEffect(() => {
    if (!minHeight) return

    const applyHeight = (rootElement: HTMLElement | null) => {
      if (rootElement) {
        rootElement.style.minHeight = minHeight
      }
    }

    applyHeight(editor.getRootElement())

    return editor.registerRootListener((nextRoot, prevRoot) => {
      if (prevRoot) {
        prevRoot.style.minHeight = ''
      }
      applyHeight(nextRoot)
    })
  }, [editor, minHeight])

  return null
}

export const EditorHeightFeatureClient = createClientFeature<EditorHeightFeatureProps>({
  plugins: [
    {
      Component: EditorHeightPlugin,
      position: 'normal',
    },
  ],
})
