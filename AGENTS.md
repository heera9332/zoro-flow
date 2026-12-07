# AI Development Instructions — Company Management Platform

## Project identity
Working name: ZoroFlow (not yet a confirmed product name).
Purpose: Build an internal company management platform for projects, tasks, leads, clients, employees, teams, documents, reporting, and business data.

## Mandatory workflow
1. Before changing code, inspect the existing repository, package manager, framework versions, folder structure, and existing conventions.
2. Read `docs/PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/RBAC_SPEC.md`, and `docs/IMPLEMENTATION_ROADMAP.md`.
3. Do not replace working functionality or restructure the repository without explaining why and obtaining approval.
4. Implement one roadmap phase or cohesive feature at a time.
5. Before coding, state the files to be created/changed and the implementation plan.
6. After coding, run available type checks, linting, tests, and Payload type generation. Report commands and results honestly.
7. Do not invent environment variables, package versions, APIs, or existing code. Inspect first.
8. If a requirement is ambiguous and materially affects data integrity, security, or architecture, ask one focused question rather than guessing.

## Technology direction
- Frontend: Next.js App Router and TypeScript.
- CMS/backend: Payload CMS 3.x.
- Primary database: PostgreSQL using Payload's supported PostgreSQL adapter.
- UI: Always use Tailwind CSS and shadcn/ui components (`src/components/ui/*`) whenever building or updating custom UI components (add missing shadcn primitives under `src/components/ui` rather than writing raw unstyled controls or custom CSS/SCSS sheets; inside Payload Admin, rely on `src/styles/tailwind-admin.css` without Tailwind preflight so Payload's built-in styles remain intact).
- Validation: Zod where it adds value; retain Payload validation for collection data.
- Realtime: Socket.IO only for features that genuinely need realtime updates.
- Files: S3-compatible object storage; do not store large files in database rows.
- Charts: Recharts or another already-installed chart library.

Verify actual installed versions and compatibility before adding or upgrading packages. Do not assume MongoDB is in use. PostgreSQL is the selected database direction.

## Code quality
- TypeScript strictness should be preserved.
- Prefer small, cohesive modules and reusable services.
- Avoid `any`; if unavoidable at a Payload boundary, isolate and explain it.
- Do not add comments to every line. Comment only non-obvious decisions.
- Do not duplicate business logic between frontend and backend.
- Keep authorization on the server. Frontend visibility is not security.
- Use transactions for multi-step operations that must succeed or fail together.
- Use pagination, filtering, indexes, and bounded queries for list endpoints.
- Avoid N+1 database access patterns.
- Do not log passwords, tokens, API keys, private client data, or secrets.
- Never commit `.env` files or credentials.

## Security requirements
- Deny access by default.
- Enforce permissions in Payload collection access functions and custom endpoint handlers.
- Validate data scope on reads, updates, deletes, exports, and custom actions.
- Never trust user IDs, role IDs, team IDs, ownership fields, or scope values supplied by the browser.
- Prevent users from changing their own roles or privilege assignments unless explicitly authorized through a separate privileged workflow.
- Treat Payload Local API `overrideAccess: true` as privileged. Use it only in trusted server-side code after explicit authorization or for narrowly scoped internal bootstrap/system operations.
- Protect system permissions and system roles from ordinary deletion or unsafe modification.
- Record security-sensitive changes in audit logs.
- Do not implement a universal bypass based only on a role name such as `admin`; use a deliberate, protected system capability and ensure it cannot be self-assigned.

## Payload-specific requirements
- Use Payload 3.x APIs that match the installed version.
- Keep collection access, field access, hooks, and custom endpoints consistent.
- For PostgreSQL, use the Payload PostgreSQL adapter and its supported migration workflow.
- Generate and maintain Payload types after schema changes.
- Do not assume MongoDB-specific query operators or adapter behavior.
- Avoid relying on hidden frontend state for authorization.
- For relationship fields, normalize populated and unpopulated relationship values before comparing IDs.

## Definition of done
A feature is not complete until:
- authorization is enforced server-side;
- input validation and error handling exist;
- loading, empty, success, and error UI states are handled where relevant;
- pagination and indexes are considered for list data;
- tests cover normal access and denied access;
- type checks and relevant tests pass;
- documentation is updated when architecture or workflows change.
