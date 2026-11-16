# Implementation Roadmap

Implement in small, reviewable phases. Do not generate the entire application in one pass.

## Phase 0 — Repository audit

- Inspect repository, package manager, framework versions, existing Payload config, auth setup, UI system, lint/typecheck/test scripts.
- Confirm whether this is a new app or an existing CRM repository.
- Produce a short repository audit and proposed file plan.
- Do not modify code in this phase.

## Phase 1 — Foundation

- Confirm Payload 3.x and PostgreSQL adapter compatibility.
- Configure PostgreSQL and environment variables.
- Establish migrations and backup approach.
- Configure Users authentication.
- Create Teams, Roles, Permissions, RolePermissions, AuditLogs.
- Implement idempotent permission seed.
- Generate Payload types.

Acceptance: app starts, migrations run, seed is repeatable, no default privilege escalation.

## Phase 2 — RBAC engine

- Implement permission registry and resolver.
- Implement resource policies.
- Implement scoped collection access.
- Implement create/update/delete ownership validation.
- Protect role and team administration.
- Add audit events.
- Add comprehensive authorization tests.

Acceptance: all RBAC tests pass, including cross-team and privilege escalation cases.

## Phase 3 — Core workspace

- Dashboard shell and navigation.
- Employees and teams management.
- Projects and milestones.
- Tasks, subtasks, comments, and attachments.
- List, Kanban, and calendar views.

Acceptance: each module uses the central authorization engine.

## Phase 4 — CRM

- Leads and pipeline stages.
- Follow-up activities.
- Clients and contacts.
- Transactional lead conversion.
- Lead and client activity history.

Acceptance: conversion is safe against retries and access is scope-filtered.

## Phase 5 — Documents and reporting

- Access-controlled document metadata and uploads.
- Project, task, lead, and workload reports.
- Scoped exports.
- Audit log viewer for authorized administrators.

Acceptance: dashboards, aggregate queries, and exports do not leak inaccessible records.

## Phase 6 — Notifications and hardening

- In-app notifications.
- Due-date reminders.
- Optional realtime updates where justified.
- Rate limits and input hardening.
- Backup/restore test.
- Security review and production deployment.

## Per-feature delivery protocol

For each feature:

1. State assumptions and affected files.
2. Define schema and migration implications.
3. Implement backend and authorization first.
4. Implement UI.
5. Add tests for allowed and denied access.
6. Run typecheck, lint, tests, and Payload type generation.
7. Summarize files changed, commands run, and known limitations.
