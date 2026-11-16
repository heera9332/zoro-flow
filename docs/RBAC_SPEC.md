# Dynamic RBAC Specification

## 1. Requirements

- Roles are database records, not hardcoded role enums.
- Permissions are database records backed by a controlled application permission registry.
- A user can have multiple roles.
- A role can have multiple permission assignments.
- Each role-permission assignment has one data scope: `own`, `team`, or `all`.
- Effective permissions are additive across active roles.
- For the same permission, the broadest valid scope wins: `all > team > own`.
- No matching permission means deny.
- Frontend checks are for UX only; backend authorization is authoritative.

## 2. Collections

### users (existing Payload auth collection)

Fields:

- roles: relationship to roles, hasMany.
- teams: relationship to teams, hasMany.
- status: active / inactive / suspended.
- manager: optional relationship to users.
  Never allow a user to update their own roles, teams, or status through ordinary profile updates.

### roles

Fields:

- name
- slug (unique)
- description
- isSystem
- status (active/inactive)

### permissions

Fields:

- name
- slug (unique, e.g. projects.view)
- module
- action
- description
- isSystem

Permissions should be seeded from a source-controlled registry. Admins may assign supported permissions but must not invent arbitrary executable permission slugs.

### role-permissions

Fields:

- role (relationship)
- permission (relationship)
- scope (own/team/all)
  Unique constraint: role + permission.

### teams

Fields:

- name
- slug (unique)
- description
- manager
- status

### audit-logs

Fields:

- actor
- action
- target collection/resource ID
- metadata (redacted; never secrets)
- timestamp
- request correlation ID where available

## 3. Permission registry

Use `module.action` slugs. Initial modules:

- projects: view, create, update, delete, assign
- tasks: view, create, update, delete, assign, complete
- leads: view, create, update, delete, convert
- clients: view, create, update, delete
- employees: view, create, update, delete
- documents: view, upload, update, delete
- reports: view, export
- settings: view, update
- roles: view, create, update, delete, manage_permissions
- permissions: view
- teams: view, create, update, delete

The registry is the authoritative list of operations implemented by the application. Seed idempotently: create missing entries, preserve IDs and assignments, and do not delete in-use permissions.

## 4. Scope semantics

- own: records owned by, created by, or assigned to the user, according to an explicit resource policy.
- team: records belonging to one of the user's active teams, plus own records only if the resource policy explicitly defines this behavior. Define this consistently per resource.
- all: all records in the applicable tenant/company boundary. For the initial single-company product, this means all company records.

Do not assume every collection uses the same ownership field. Define a resource policy per collection. Example:

- projects: owner, team
- tasks: assignee and/or createdBy, team
- leads: assignedTo and/or createdBy, team
- clients: owner, team
- documents: owner, team

For fields that can be multi-valued (e.g. project members), define explicit semantics rather than silently treating them as owner fields.

## 5. Authorization rules

- Deny by default.
- Check user is authenticated and active.
- Resolve only active roles.
- Resolve only active permissions/assignments if status fields exist.
- Validate role and team relationships server-side.
- Apply scope to read queries and to individual update/delete operations.
- On update, authorize access to the original record and validate the proposed new owner/team/project relationships.
- On create, derive or validate owner/team from the authenticated user and permitted team memberships.
- Prevent privilege escalation through user profile updates, role updates, team changes, custom endpoints, imports, and Local API calls.
- Do not trust IDs or scope values supplied by the browser.
- Never treat a UI-hidden button as authorization.
- Ensure exports and aggregate reports apply the same scope constraints.

## 6. Special cases

- A permission to create does not automatically imply permission to assign to anyone.
- `tasks.assign` should be checked separately from `tasks.update`.
- `leads.convert` should be checked separately from `leads.update`.
- `reports.export` should be checked separately from `reports.view`.
- Role/permission administration must be restricted to a privileged capability.
- System role protection must be enforced server-side, not only by readOnly admin UI fields.
- Avoid a hardcoded `role.slug === 'admin'` bypass. If a bootstrap/system administrator capability exists, protect assignment and changes to it.

## 7. Caching

Start without a cross-request permission cache unless profiling proves it is needed.
If caching is added:

- key by user and permission revision;
- invalidate when user roles, team memberships, role status, role-permission assignments, or relevant permission status changes;
- do not use stale grants after revocation;
- define behavior for multi-instance deployments.

## 8. Required tests

- unauthenticated request denied;
- inactive user denied;
- inactive role grants nothing;
- user with no roles denied;
- multiple roles combine;
- broadest scope wins;
- own scope cannot access another user's record;
- team scope cannot access another team's record;
- all scope works only with explicit grant;
- changing owner/team on update cannot escape scope;
- user cannot self-assign roles;
- custom endpoints enforce permissions;
- exports and dashboards do not leak out-of-scope data.
