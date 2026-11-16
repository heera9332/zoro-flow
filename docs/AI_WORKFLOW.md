# How to Work With an AI Coding Agent

## Initial prompt

Read `AGENTS.md` and every document in `docs/`. First inspect the repository and report:

1. current framework and package versions;
2. package manager and available scripts;
3. current Payload configuration and database adapter;
4. existing authentication and collections;
5. current folder structure;
6. gaps against the project specification;
7. a proposed implementation plan for Phase 0 and Phase 1.

Do not write or modify code until the repository audit is presented and approved.

## Feature prompt template

Implement [FEATURE NAME] according to `AGENTS.md` and the relevant documents in `docs/`.

Before coding:

- inspect related existing files;
- identify schema/migration changes;
- list files to create or modify;
- explain authorization rules and edge cases.

Then implement only this feature. Include:

- Payload collection/API implementation;
- server-side authorization and data scope;
- frontend UI and states;
- validation and error handling;
- tests for success and denied access;
- type generation and verification.

Do not change unrelated functionality. Do not claim tests passed unless they were actually run. At the end, summarize changed files, commands/results, and remaining risks.

## Debugging prompt

Investigate [ERROR]. Reproduce or trace the issue using the existing code. Identify the root cause before changing code. Make the smallest safe fix, add a regression test, and run relevant checks. Do not rewrite unrelated files.

## Review prompt

Review the current changes against `AGENTS.md`, `docs/RBAC_SPEC.md`, and the feature requirements. Prioritize security, data integrity, authorization bypasses, migration safety, and regressions. Report findings with file paths and severity before proposing fixes.
