# Technical Architecture

## 1. Selected stack
- Next.js App Router + TypeScript.
- Payload CMS 3.x for CMS, authentication, collections, access control, and APIs.
- PostgreSQL as the primary database using the official Payload PostgreSQL adapter compatible with the installed Payload version.
- Tailwind CSS and shadcn/ui where appropriate.
- S3-compatible object storage for uploads.
- Socket.IO only when realtime behavior is required.
- Recharts for analytics if a chart library is needed.

PostgreSQL is the selected database direction. Do not introduce MongoDB as a second primary database.

## 2. High-level boundaries
- UI: presentation, forms, navigation, optimistic interactions only where safe.
- Payload collections: persisted business entities and collection-level access.
- Domain services: business workflows such as lead conversion, task assignment, project completion.
- Authorization module: resolves permissions and builds resource-scoped queries.
- Infrastructure: email, file storage, realtime, scheduled jobs.

Business rules must live in server-side services/hooks, not only in React components.

## 3. Suggested project structure
Adapt to the repository rather than forcing this exact structure.

src/
  app/
  collections/
    Users.ts
    Roles.ts
    Permissions.ts
    RolePermissions.ts
    Teams.ts
    Projects.ts
    Tasks.ts
    Leads.ts
    Clients.ts
    Documents.ts
    AuditLogs.ts
  access/
    permissionRegistry.ts
    resolvePermissions.ts
    resourcePolicies.ts
    authorization.ts
  services/
    projects/
    tasks/
    leads/
    audit/
  hooks/
  components/
  lib/
  payload.config.ts

## 4. Data modeling principles
- Use relational relationships for core entities.
- Use join collections for relationships that need metadata, uniqueness, or auditability.
- Use JSONB only for genuinely flexible custom data, not as a replacement for core relational fields.
- Define indexes for frequently filtered fields: status, assignee, team, project, due date, createdAt, and relationship foreign keys.
- Use unique constraints for slugs and role-permission assignments.
- Use transactions for multi-record business operations.
- Prefer soft archive/status fields for business records where history matters; define retention rules before permanent deletion.
- Store file metadata and storage keys, not binary file bodies, in ordinary business collections.

## 5. Important Payload/PostgreSQL notes
- Use the Payload PostgreSQL adapter, not MongoDB adapter APIs.
- Follow the installed Payload version's migration generation and migration execution workflow.
- Regenerate Payload TypeScript types after collection changes.
- Confirm the exact adapter and package versions before writing adapter-specific configuration.
- Do not copy MongoDB-specific query examples into PostgreSQL code.

## 6. API strategy
Use Payload REST/Local API for standard collection CRUD where appropriate. Use custom Payload endpoints or server-side domain services for multi-step workflows:
- lead conversion;
- project member assignment;
- task bulk actions;
- report exports;
- permission administration.

Every custom endpoint must authenticate, authorize, validate input, apply record scope, and audit sensitive actions.

## 7. Realtime
Do not add Socket.IO to every module by default. Start with standard server mutations and refresh/revalidation. Add realtime for chat, live task updates, presence, or notification delivery only when product requirements justify it.
