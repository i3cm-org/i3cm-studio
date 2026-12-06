# 0003 — The studio edits the declarative part; module code is written in an IDE

- Status: accepted
- Date: 2026-11-29

## Context

A module has a declarative part (types, aspects, views, profiles, rooms, texts) and code
(operations and hooks as a WebAssembly component). The declarative part benefits from being
checked against the live catalog of a tenant. Code needs a compiler, a debugger and tests, which
classic IDEs provide.

## Decision

1. The studio edits and checks the files below `i3cm/` only; it never writes `ops/`.
2. For code, the local tool writes scaffolds from the declarations (`i3cm scaffold ops`,
   `i3cm scaffold ui`, `i3cm scaffold worker`): one branch per declared operation, templates per
   aspect and node type.
3. The studio does not run the code of a module under development and does not put its types into
   force in the tenant.

## Alternatives considered

- **Editing module code in the studio:** developers already have IDEs with compiler, debugger and
  tests for it.
- **Putting a module's types into force while it is edited:** needs tables for an unfinished
  catalog in a live tenant.

## Consequences

- Trying a module with data means building its package, installing and activating it in a
  development tenant.
- The scaffolds and the declarations must stay in step; the scaffolds are regenerated with
  `--force` after committing.
