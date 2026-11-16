import {
  $applyNodeReplacement,
  type DOMConversionMap,
  type DOMConversionOutput,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalNode,
  type NodeKey,
  type SerializedTextNode,
  type Spread,
  TextNode,
} from 'lexical'

export type SerializedMentionNode = Spread<
  {
    userId: string | number
    mentionName: string
  },
  SerializedTextNode
>

export class MentionNode extends TextNode {
  __userId: string | number
  __mentionName: string

  static getType(): string {
    return 'mention'
  }

  static clone(node: MentionNode): MentionNode {
    return new MentionNode(node.__userId, node.__mentionName, node.__text, node.__key)
  }

  constructor(
    userId: string | number = '',
    mentionName: string = '',
    text?: string,
    key?: NodeKey
  ) {
    super(text ?? (mentionName ? `@${mentionName}` : '@'), key)
    this.__userId = userId
    this.__mentionName = mentionName
  }

  createDOM(config: EditorConfig): HTMLElement {
    const dom = super.createDOM(config)
    dom.className = 'lexical-mention'
    dom.style.backgroundColor = 'var(--theme-elevation-150, #e2e8f0)'
    dom.style.color = 'var(--theme-primary-700, #2563eb)'
    dom.style.fontWeight = '500'
    dom.style.padding = '1px 5px'
    dom.style.borderRadius = '4px'
    dom.style.display = 'inline-block'
    dom.style.cursor = 'pointer'
    dom.setAttribute('data-user-id', String(this.__userId))
    dom.setAttribute('data-mention-name', this.__mentionName)
    return dom
  }

  exportDOM(): DOMExportOutput {
    const element = document.createElement('span')
    element.className = 'lexical-mention'
    element.setAttribute('data-user-id', String(this.__userId))
    element.setAttribute('data-mention-name', this.__mentionName)
    element.textContent = this.getTextContent()
    return { element }
  }

  static importDOM(): DOMConversionMap | null {
    return {
      span: (domNode: HTMLElement) => {
        if (!domNode.hasAttribute('data-user-id')) {
          return null
        }
        return {
          conversion: convertMentionElement,
          priority: 1,
        }
      },
    }
  }

  exportJSON(): SerializedMentionNode {
    return {
      ...super.exportJSON(),
      type: 'mention',
      userId: this.__userId,
      mentionName: this.__mentionName,
      version: 1,
    }
  }

  static importJSON(serializedNode: SerializedMentionNode): MentionNode {
    const node = $createMentionNode(
      serializedNode.userId,
      serializedNode.mentionName,
      serializedNode.text
    )
    node.setFormat(serializedNode.format)
    node.setDetail(serializedNode.detail)
    node.setMode(serializedNode.mode)
    node.setStyle(serializedNode.style)
    return node
  }

  canInsertTextAfter(): boolean {
    return true
  }

  canInsertTextBefore(): boolean {
    return false
  }

  isTextEntity(): boolean {
    return true
  }
}

function convertMentionElement(domNode: HTMLElement): DOMConversionOutput | null {
  const userId = domNode.getAttribute('data-user-id')
  const mentionName = domNode.getAttribute('data-mention-name') || domNode.textContent || ''
  if (userId) {
    return { node: $createMentionNode(userId, mentionName) }
  }
  return null
}

export function $createMentionNode(
  userId: string | number,
  mentionName: string,
  text?: string
): MentionNode {
  const mentionNode = new MentionNode(userId, mentionName, text)
  mentionNode.setMode('segmented').toggleDirectionless()
  return $applyNodeReplacement(mentionNode)
}

export function $isMentionNode(node: LexicalNode | null | undefined): node is MentionNode {
  return node instanceof MentionNode
}
