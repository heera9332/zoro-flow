import { createNode, createServerFeature } from '@payloadcms/richtext-lexical'
import { MentionNode } from '../nodes/MentionNode'

export const MentionsFeature = createServerFeature({
  key: 'mentions',
  feature: {
    ClientFeature: '@/features/mentions/client#MentionsFeatureClient',
    nodes: [
      createNode({
        converters: {
          html: {
            converter: ({ node }: { node: any }) => {
              return `<span class="lexical-mention" data-user-id="${node.userId || node.__userId}">@${node.mentionName || node.__mentionName}</span>`
            },
            nodeTypes: [MentionNode.getType()],
          },
        },
        node: MentionNode as any,
      }),
    ],
  },
})
