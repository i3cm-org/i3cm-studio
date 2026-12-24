# 0005 — The server enforces the path rules of source files

- Status: accepted
- Date: 2026-11-29 (updated 2026-12-24)

## Context

Source files can be written by the workbench, the local tool, the file system and the API. A path
like `../ops/x.rs` or a second `module.ts` in the same module would break `i3cm studio save` or
write outside `i3cm/`. Checks in each client are easy to bypass and drift apart.

## Decision

1. The module carries code (a WebAssembly component) with two hooks on `studio:SourceFile`:
   `checkPath` before create and update, `checkUnique` once at the end of the transaction, for all
   files it changed (also when a file is linked to its module). It reads as the module's carrier.
2. The rules are one set: relative path inside `i3cm/`, `/` as separator, no empty, `.`, `..` or
   hidden parts, no backslash or control character, at most 512 characters; unique within the
   module.
3. Errors name the next step (`studio.bad_path` 422, `studio.duplicate_path` 409, with `params` and
   a `hint`).

## Alternatives considered

- **Checks in the clients only:** the file system and the API would bypass them.
- **A database constraint:** the kernel offers no constraint over an attribute and a reference
  end of a module's type.

## Consequences

- Every way of writing gets the same answer.
- The uniqueness check is not atomic across concurrent orders; the limit is documented.
