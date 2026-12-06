# 0009 — Sources are checked on the server, in their unsaved state

- Status: accepted
- Date: 2026-11-27

## Context

A module's declarations are checked by `typecat` and by the server's catalog checker. A second
implementation of these checks in the browser would drift from the one that decides at
installation. Developers want to see problems while they type, not after saving.

## Decision

1. The browser runs no compiler. After each change (debounced) the workbench sends the unsaved
   state of all files to the server's source check.
2. The server builds the sources with `typecat` against the kernel's types and the installed
   modules they require, and runs its catalog checker; the answer lists every issue.
3. While there are errors, the last good catalog stays on screen.

## Alternatives considered

- **A compiler in the browser:** a second version of the checks, out of step with the server.
- **Checking only saved files:** problems show up late, after a write.

## Consequences

- The server builds declarations sent by the caller; the check is therefore open only in
  development tenants and to people who may write source files.
- Outside the kernel image the server needs `node` and `typecat`.
