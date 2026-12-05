import {
  BoldFeature,
  ItalicFeature,
  UnderlineFeature,
  StrikethroughFeature,
  LinkFeature,
  ParagraphFeature,
  HeadingFeature,
  FixedToolbarFeature,
  InlineToolbarFeature,
  OrderedListFeature,
  UnorderedListFeature,
  BlockquoteFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import { EditorHeightFeature } from '../features/editor-height/server'
import { MentionsFeature } from '../features/mentions/server'

type LexicalEditorProvider = ReturnType<typeof lexicalEditor>

export interface DefaultLexicalOptions {
  minHeight?: number | string
}

function buildDefaultLexicalEditor(
  options?: DefaultLexicalOptions
): LexicalEditorProvider {
  const minHeight = options?.minHeight ?? 140

  return lexicalEditor({
    features: () => [
      ParagraphFeature(),
      HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      StrikethroughFeature(),
      OrderedListFeature(),
      UnorderedListFeature(),
      BlockquoteFeature(),
      LinkFeature({
        enabledCollections: ['projects', 'tasks', 'media'],
      }),
      MentionsFeature(),
      EditorHeightFeature({ minHeight }),
      InlineToolbarFeature(),
      FixedToolbarFeature(),
    ],
  })
}

const baseDefaultLexical = buildDefaultLexicalEditor()

/**
 * Minimal Lexical RichText editor based on Payload's website template,
 * extended with custom Mention support (@ trigger and /mention slash command)
 * and configurable minimum height (`defaultLexical({ minHeight: 200 })`).
 */
export function defaultLexical(
  options?: DefaultLexicalOptions
): LexicalEditorProvider
export function defaultLexical(
  args: Parameters<LexicalEditorProvider>[0]
): ReturnType<LexicalEditorProvider>
export function defaultLexical(
  arg?: DefaultLexicalOptions | Parameters<LexicalEditorProvider>[0]
): LexicalEditorProvider | ReturnType<LexicalEditorProvider> {
  if (arg && typeof arg === 'object' && 'config' in arg && arg.config) {
    return baseDefaultLexical(arg)
  }
  return buildDefaultLexicalEditor(arg as DefaultLexicalOptions | undefined)
}

/**
 * Helper to construct a standard Lexical JSON root structure for programmatically
 * creating or seeding rich text content.
 */
export function createLexicalContent(text: string) {
  return {
    root: {
      type: 'root',
      format: '' as const,
      indent: 0,
      version: 1,
      children: [
        {
          type: 'paragraph',
          format: '' as const,
          indent: 0,
          version: 1,
          children: [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
              version: 1,
            },
          ],
          direction: 'ltr' as const,
        },
      ],
      direction: 'ltr' as const,
    },
  }
}

/**
 * Helper to construct Lexical content containing a MentionNode.
 */
export function createLexicalWithMention(
  preText: string,
  userId: string | number,
  mentionName: string,
  postText: string = ''
) {
  const children: any[] = []

  if (preText) {
    children.push({
      type: 'text',
      detail: 0,
      format: 0,
      mode: 'normal',
      style: '',
      text: preText,
      version: 1,
    })
  }

  children.push({
    type: 'mention',
    userId,
    mentionName,
    text: `@${mentionName}`,
    format: 0,
    detail: 0,
    mode: 'segmented',
    style: '',
    version: 1,
  })

  if (postText) {
    children.push({
      type: 'text',
      detail: 0,
      format: 0,
      mode: 'normal',
      style: '',
      text: postText,
      version: 1,
    })
  }

  return {
    root: {
      type: 'root',
      format: '' as const,
      indent: 0,
      version: 1,
      children: [
        {
          type: 'paragraph',
          format: '' as const,
          indent: 0,
          version: 1,
          children,
          direction: 'ltr' as const,
        },
      ],
      direction: 'ltr' as const,
    },
  }
}

/**
 * Traverses Lexical JSON content to extract all mentioned user IDs.
 */
export function extractMentionsFromLexical(content: any): Array<string | number> {
  const userIds: Array<string | number> = []
  if (!content || typeof content !== 'object') return userIds

  function traverse(node: any) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'mention' && (node.userId !== undefined || node.__userId !== undefined)) {
      const id = node.userId ?? node.__userId
      if (id !== undefined && id !== null && id !== '') {
        userIds.push(id)
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        traverse(child)
      }
    }
  }

  traverse(content.root || content)
  return Array.from(new Set(userIds))
}
