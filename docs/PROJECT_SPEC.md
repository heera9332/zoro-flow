# Product Requirements — Company Management Platform

## 1. Product overview

Build a web-based company workspace that centralizes company operations. The platform will initially serve one company and its employees, with the architecture kept extensible for a future client portal or multi-company SaaS model. Do not implement multi-tenancy unless explicitly approved.

Working product name: ZoroFlow (provisional).

## 2. Primary modules

### Dashboard

- Role-aware dashboard.
- Active projects, task workload, overdue tasks, lead pipeline, recent activity.
- Personal "My Work" view.
- Metrics must be based on records the current user is authorized to access.

### Projects

- Create, edit, archive, and view projects.
- Project owner/manager, team, members, client, status, priority, dates, budget and description.
- Milestones and project progress.
- Project files, comments, and activity timeline.
- Project visibility and record scope must be enforced server-side.

### Tasks

- Tasks and subtasks.
- Project association, title, description, creator, assignee, team, priority, status, start date, due date.
- Comments, attachments, activity history, and optional time entries.
- List, Kanban, and calendar views.
- Support assignment and reassignment only when authorized.
- Prevent unauthorized users from changing ownership, team, or project association.

### Leads and sales pipeline

- Lead source, contact details, company, assigned user, team, status/stage, estimated value, next follow-up, notes.
- Follow-up activities and reminders.
- Lead conversion into a client/contact and optionally a project.
- Conversion must be transactional/idempotent so retries do not create duplicate clients or projects.

### Clients and contacts

- Client/company profile and contact people.
- Associated leads, projects, documents, and activity history.
- Client portal is not part of the initial release unless explicitly selected.

### Employees and teams

- User profiles, active/inactive status, department/team membership, manager.
- Multiple roles per user.
- Team membership may be multiple.
- Employee administration must not allow privilege escalation.

### Documents and business data

- File metadata and access-controlled uploads.
- Links to projects, tasks, clients, or leads.
- Custom fields and structured metadata may use PostgreSQL JSONB where appropriate.
- Sensitive credentials must not be stored as ordinary custom fields. If a secrets vault is later required, design it as a separate encrypted feature.

### Reports

- Project status and progress.
- Task completion and overdue work.
- Lead funnel and conversion.
- Team workload.
- Export only when the user has the relevant report/export permission and record scope.

### Notifications and audit

- In-app notifications for assignments, mentions, due dates, and relevant workflow events.
- Audit records for sensitive changes and administrative actions.
- Notifications must not leak records to unauthorized recipients.

## 3. Core workflows

1. Admin creates teams and assigns employees.
2. Admin creates roles and assigns permissions and scopes.
3. Authorized users create projects and assign project teams.
4. Team members create and complete tasks within their access.
5. Sales users manage leads and convert qualified leads.
6. Managers review workload and reports within their data scope.

## 4. Non-functional requirements

- Responsive desktop-first web UI, usable on mobile.
- Server-side authorization on every protected operation.
- Auditability of privilege changes and sensitive operations.
- Reliable pagination, filtering, sorting, and search.
- Database migrations and backups.
- Secure file access.
- Accessible forms and controls.
- Clear empty, loading, validation, and error states.

## 5. Explicitly undecided items

Do not assume these without confirmation:

- Client portal in initial release.
- Multi-company / SaaS tenancy.
- Billing, invoicing, payroll, attendance.
- Email, WhatsApp, or calendar integrations.
- Advanced time tracking.
- Custom workflow automation.
- Mobile native application.
