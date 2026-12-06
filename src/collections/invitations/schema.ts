import type { CollectionConfig } from 'payload'
import { canManageInvitations, computeExpiryDate } from '@/services/invitationService'

export const invitationsSchema: Omit<CollectionConfig, 'hooks' | 'endpoints'> = {
  slug: 'invitations',
  admin: {
    useAsTitle: 'email',
    group: 'Organization',
    defaultColumns: ['email', 'status', 'roles', 'teams', 'projects', 'expiresAt', 'createdAt'],
    components: {
      beforeList: ['@/collections/invitations/components/InviteUserBanner#InviteUserBanner'],
    },
  },
  access: {
    read: async ({ req }) => canManageInvitations(req, 'view'),
    create: async ({ req }) => canManageInvitations(req, 'create'),
    update: async ({ req }) => canManageInvitations(req, 'update'),
    delete: async ({ req }) => canManageInvitations(req, 'delete'),
  },
  fields: [
    {
      name: 'email',
      type: 'email',
      required: true,
      index: true,
      admin: {
        description: 'Email address of the user being invited.',
      },
    },
    {
      name: 'displayName',
      label: 'Display Name (Optional)',
      type: 'text',
      admin: {
        description: 'Optional pre-filled display name for the new user.',
      },
    },
    {
      name: 'roles',
      type: 'relationship',
      relationTo: 'roles',
      hasMany: true,
      required: true,
      admin: {
        description: 'Required role(s) assigned to the user when they accept this invitation.',
      },
    },
    {
      name: 'teams',
      type: 'relationship',
      relationTo: 'teams',
      hasMany: true,
      admin: {
        description: 'Optional team(s) the user will join upon accepting.',
      },
    },
    {
      name: 'projects',
      type: 'relationship',
      relationTo: 'projects',
      hasMany: true,
      admin: {
        description: 'Optional project(s) the user will be added to as a member.',
      },
    },
    {
      name: 'message',
      label: 'Personal Message (Optional)',
      type: 'textarea',
      admin: {
        description: 'Optional note included in the invitation email and landing page.',
      },
    },
    {
      name: 'invitationActions',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/collections/invitations/components/InvitationActions#InvitationActions',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Revoked', value: 'revoked' },
        { label: 'Expired', value: 'expired' },
      ],
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        update: () => false,
      },
    },
    {
      name: 'invitedBy',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        update: () => false,
      },
    },
    {
      name: 'expiresAt',
      type: 'date',
      required: true,
      defaultValue: () => computeExpiryDate(),
      admin: {
        position: 'sidebar',
        description: 'Expiration date for this invitation link.',
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'acceptedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
      access: {
        update: () => false,
      },
    },
    {
      name: 'acceptedUser',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        update: () => false,
      },
    },
    {
      name: 'emailDeliveryStatus',
      type: 'select',
      defaultValue: 'not_configured',
      options: [
        { label: 'Sent', value: 'sent' },
        { label: 'Failed', value: 'failed' },
        { label: 'Not Configured', value: 'not_configured' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        update: () => false,
      },
    },
    {
      name: 'lastSentAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
      access: {
        update: () => false,
      },
    },
    {
      name: 'tokenHash',
      type: 'text',
      index: true,
      admin: {
        hidden: true,
      },
      access: {
        read: () => false,
        update: () => false,
      },
    },
  ],
  timestamps: true,
}
