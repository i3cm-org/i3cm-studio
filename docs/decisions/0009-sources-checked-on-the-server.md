# 0009 — Sources are checked on the server, in their unsaved state

- Status: accepted
- Date: 2026-11-27 (updated 2026-12-07, 2026-12-16)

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
  development tenants. Before kernel 0.12.0 it was also limited to guardians and to people who
  may write source files. From kernel 0.12.0 on any signed-in account of a development tenant may
  call it, without a profile of the studio (see [0008](0008-studio-leaves-the-kernel-repository.md)).
- Each check is bounded in size and time, and only development tenants offer it. Kernel 0.12.0
  did not limit how many checks run at the same time; from kernel 0.12.2 on at most 2 run per
  tenant and 4 per instance, and one more is answered with `429 check.busy`. The workbench of
  `0.4.0-pre.1` keeps the last issues then, says so and tries again after 2 seconds, at most three
  times; the next change checks again.
- Outside the kernel image the server needs `node` and `typecat`.
