# 0008 — The studio leaves the kernel repository

- Status: proposed
- Date: 2026-12-06

## Context

The studio is a module like others, yet parts of it live in the kernel repository (see
[0007](0007-workbench-as-kernel-component.md)). Modules now bring browser code of their own, and
the modules that come with the kernel image are built from their own repositories as signed
packages. The project decided that the studio leaves the kernel repository; how far the cut goes is
being worked out.

## Decision (proposed)

1. Everything that belongs to the studio and nothing else moves into this repository: the
   workbench as browser code of the module, with its tests.
2. The kernel keeps general building blocks: editor, diagram, issue list, and a source check for
   development tenants that is not tied to the studio's types.
3. The studio comes back into the kernel image as a package of its own, like the other modules
   bundled with it. Being bundled does not make it mandatory.

## Open questions

- Is the studio active in every tenant, only in development tenants (as in
  [0004](0004-development-tenants-only.md)), or activated by hand?
- Does the local tool `i3cm studio` move with the module, or stay in the kernel's program?
- Does the workbench become module code, or stay a kernel component as in 0007?
- Who may call the source check?

## Alternatives considered

- **Keep the current split:** the kernel repository would keep code that only the studio uses.

## Consequences

- Kernel and studio release independently; the kernel image pins a studio package.
- The kernel must offer what the module's browser code needs from the frame.
- This record becomes accepted, and 0007 superseded, once the open questions are answered.
