import { createServerFeature } from '@payloadcms/richtext-lexical'

export interface EditorHeightFeatureProps {
  minHeight?: number | string
}

export const EditorHeightFeature = createServerFeature<
  EditorHeightFeatureProps,
  EditorHeightFeatureProps,
  EditorHeightFeatureProps
>({
  key: 'editorHeight',
  feature: ({ props }) => ({
    ClientFeature: '@/features/editor-height/client#EditorHeightFeatureClient',
    clientFeatureProps: {
      minHeight: props?.minHeight,
    },
  }),
})
