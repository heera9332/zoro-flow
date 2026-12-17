import { GoogleAccountSettings as GoogleAccountSettings_ea02b42a5ebd6139433d19b944d22f02 } from '@/collections/users/components/GoogleAccountSettings'
import { InvitationActions as InvitationActions_f411076dd36a4c423643954f50ae1938 } from '@/collections/invitations/components/InvitationActions'
import { InviteUserBanner as InviteUserBanner_fb29208ebac642b8d9dd106dd8db98ce } from '@/collections/invitations/components/InviteUserBanner'
import { RscEntryLexicalCell as RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { RscEntryLexicalField as RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { LexicalDiffComponent as LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { FixedToolbarFeatureClient as FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { InlineToolbarFeatureClient as InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { EditorHeightFeatureClient as EditorHeightFeatureClient_c38334c5387477f6662ad07d03eef12e } from '@/features/editor-height/client'
import { MentionsFeatureClient as MentionsFeatureClient_55d9be3ec16b5af0515ef7d511dca15f } from '@/features/mentions/client'
import { LinkFeatureClient as LinkFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { BlockquoteFeatureClient as BlockquoteFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { UnorderedListFeatureClient as UnorderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { OrderedListFeatureClient as OrderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { StrikethroughFeatureClient as StrikethroughFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { UnderlineFeatureClient as UnderlineFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { BoldFeatureClient as BoldFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { ItalicFeatureClient as ItalicFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { HeadingFeatureClient as HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { ParagraphFeatureClient as ParagraphFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { TaskRecurrenceField as TaskRecurrenceField_468f8cf89d38f9370a552ae4a63fb23e } from '@/collections/tasks/components/TaskRecurrenceField'
import { TaskCommentsSection as TaskCommentsSection_0ca2bd10af7ba11fc7acda90a288253b } from '@/collections/tasks/components/TaskCommentsSection'
import { TasksListView as TasksListView_6ef95ff9f5cb656904bcaa7deb19ed04 } from '@/collections/tasks/components/TasksListView'
import { TaskSeriesActions as TaskSeriesActions_74759d9a3c45948ed3e4e1f30aa37526 } from '@/collections/task-series/components/TaskSeriesActions'
import { NotesListView as NotesListView_6d76623fd8b714f91768fc49c655a121 } from '@/collections/notes/components/NotesListView'
import { AppAppearancePreviewField as AppAppearancePreviewField_03942d346fc2da8eee4c396fa8932150 } from '@/global/app-appearance/components/AppAppearancePreviewField'
import { HexColorField as HexColorField_b4ff2591f23cdb28a85972fafad64753 } from '@/global/app-appearance/components/HexColorField'
import { BrandIcon as BrandIcon_44c5321cb372cb3c01b3ee48344e958b } from '@/components/branding/BrandIcon'
import { BrandLogo as BrandLogo_5052ec28c9e9679b71577e26f39d2552 } from '@/components/branding/BrandLogo'
import { NotificationBell as NotificationBell_1d51538668b30a75f941bb5242e1c13d } from '@/collections/notifications/components/NotificationBell'
import { GoogleLoginSection as GoogleLoginSection_04e1509d4923572ab24a38ba7a17fdc8 } from '@/components/auth/GoogleLoginSection'
import { DashboardSummary as DashboardSummary_9d8a373d62d0be7b819255d776e20826 } from '@/components/dashboard/DashboardSummary'
import { WorkTracker as WorkTracker_da57345d8e0ff57607d9eaada72b4ba0 } from '@/components/dashboard/WorkTracker'
import { SidebarBrand as SidebarBrand_855bdfdcd6614e32daad5c4efaec48f9 } from '@/components/branding/SidebarBrand'
import { AppAppearanceProvider as AppAppearanceProvider_fe74cf36be08175c93d1cbe372f9c500 } from '@/global/app-appearance/components/AppAppearanceProvider'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "@/collections/users/components/GoogleAccountSettings#GoogleAccountSettings": GoogleAccountSettings_ea02b42a5ebd6139433d19b944d22f02,
  "@/collections/invitations/components/InvitationActions#InvitationActions": InvitationActions_f411076dd36a4c423643954f50ae1938,
  "@/collections/invitations/components/InviteUserBanner#InviteUserBanner": InviteUserBanner_fb29208ebac642b8d9dd106dd8db98ce,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalCell": RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalField": RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#LexicalDiffComponent": LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/client#FixedToolbarFeatureClient": FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#InlineToolbarFeatureClient": InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@/features/editor-height/client#EditorHeightFeatureClient": EditorHeightFeatureClient_c38334c5387477f6662ad07d03eef12e,
  "@/features/mentions/client#MentionsFeatureClient": MentionsFeatureClient_55d9be3ec16b5af0515ef7d511dca15f,
  "@payloadcms/richtext-lexical/client#LinkFeatureClient": LinkFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#BlockquoteFeatureClient": BlockquoteFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#UnorderedListFeatureClient": UnorderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#OrderedListFeatureClient": OrderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#StrikethroughFeatureClient": StrikethroughFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#UnderlineFeatureClient": UnderlineFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#BoldFeatureClient": BoldFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#ItalicFeatureClient": ItalicFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#HeadingFeatureClient": HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#ParagraphFeatureClient": ParagraphFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@/collections/tasks/components/TaskRecurrenceField#TaskRecurrenceField": TaskRecurrenceField_468f8cf89d38f9370a552ae4a63fb23e,
  "@/collections/tasks/components/TaskCommentsSection#TaskCommentsSection": TaskCommentsSection_0ca2bd10af7ba11fc7acda90a288253b,
  "@/collections/tasks/components/TasksListView#TasksListView": TasksListView_6ef95ff9f5cb656904bcaa7deb19ed04,
  "@/collections/task-series/components/TaskSeriesActions#TaskSeriesActions": TaskSeriesActions_74759d9a3c45948ed3e4e1f30aa37526,
  "@/collections/notes/components/NotesListView#NotesListView": NotesListView_6d76623fd8b714f91768fc49c655a121,
  "@/global/app-appearance/components/AppAppearancePreviewField#AppAppearancePreviewField": AppAppearancePreviewField_03942d346fc2da8eee4c396fa8932150,
  "@/global/app-appearance/components/HexColorField#HexColorField": HexColorField_b4ff2591f23cdb28a85972fafad64753,
  "@/components/branding/BrandIcon#BrandIcon": BrandIcon_44c5321cb372cb3c01b3ee48344e958b,
  "@/components/branding/BrandLogo#BrandLogo": BrandLogo_5052ec28c9e9679b71577e26f39d2552,
  "@/collections/notifications/components/NotificationBell#NotificationBell": NotificationBell_1d51538668b30a75f941bb5242e1c13d,
  "@/components/auth/GoogleLoginSection#GoogleLoginSection": GoogleLoginSection_04e1509d4923572ab24a38ba7a17fdc8,
  "@/components/dashboard/DashboardSummary#DashboardSummary": DashboardSummary_9d8a373d62d0be7b819255d776e20826,
  "@/components/dashboard/WorkTracker#WorkTracker": WorkTracker_da57345d8e0ff57607d9eaada72b4ba0,
  "@/components/branding/SidebarBrand#SidebarBrand": SidebarBrand_855bdfdcd6614e32daad5c4efaec48f9,
  "@/global/app-appearance/components/AppAppearanceProvider#AppAppearanceProvider": AppAppearanceProvider_fe74cf36be08175c93d1cbe372f9c500,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-s3/client#S3ClientUploadHandler": S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24
}
