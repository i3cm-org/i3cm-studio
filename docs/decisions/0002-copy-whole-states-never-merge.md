# 0002 — Loading and saving copy whole states and never merge

- Status: accepted
- Date: 2026-11-27

## Context

A module's sources exist twice: in the git repository of the developer and in the development
tenant. Both can change. Merging text in the tool would duplicate what git already does well, and
a wrong merge in a module declaration is hard to see.

## Decision

1. `i3cm studio load` makes the tenant equal to the files below `i3cm/` on disk, in one order (all
   or nothing). `i3cm studio save` makes the disk equal to the tenant, only below `i3cm/`.
2. Each file records `diskHash`, the hash of the file on disk at the last load or save. A command
   stops when the other side changed a file since then; `--force` goes on.
3. `i3cm studio status` shows per file which side changed, without writing.

## Alternatives considered

- **Merging in the tool:** duplicates what git does; the tool warns instead.

## Consequences

- git stays the history and the place to merge; the tenant is a working copy.
- Work on one module happens on one side at a time; a change on both sides must be resolved by
  hand, for example by saving with `--force` on a branch and merging with git.
- One clone per tenant: two clones of the same module against one tenant are not told apart.
