# 0008 — The studio leaves the kernel repository

- Status: accepted
- Date: 2026-12-06 (accepted 2026-12-07, updated 2026-12-16)

## Context

The studio is a module like others, yet parts of it live in the kernel repository (see
[0007](0007-workbench-as-kernel-component.md)). Modules now bring browser code of their own, and
the modules that come with the kernel image are built from their own repositories as signed
packages. The project decided that the studio leaves the kernel repository. When this record was
proposed, four questions were open: where the studio is active, where the local tool lives, whether
the workbench becomes module code, and who may call the source check. They are answered below.

## Decision

1. Everything that belongs to the studio and nothing else moves into this repository: the
   workbench becomes browser code of the module, with its tests.
2. The kernel keeps general building blocks: editor, diagram, issue list, and a source check for
   development tenants that is not tied to the studio's types.
3. The studio comes back into the kernel image as a package of its own, like the other modules
   bundled with it. It is active by itself only in development tenants: the kernel activates it
   when a development tenant is created and when the modules of such a tenant are synchronized,
   and never in other tenants (see [0004](0004-development-tenants-only.md)).
4. The local tool `i3cm studio` stays in the kernel's program `i3cm` for kernel 0.12. It is a
   client of the public API and knows only the names of the module's types, reference end and
   room; the kernel's build depends on no file of the studio. Moving it out is left for later.
5. Any signed-in account of a development tenant may call the source check; it needs no profile of
   the studio. Kernel 0.12.0 implements this (see [0009](0009-sources-checked-on-the-server.md)).

The delivery comes in this order, each step a working state of its own:

1. `0.3.1`: the current module, built and documented for kernel 0.12.0; the workbench is still
   the kernel's component and the package is installed by hand.
2. The kernel offers what the module's browser code needs from the frame, and limits how many
   source checks run at the same time.
3. `0.4.0`: the workbench as the module's own code, active by itself in development tenants,
   bundled with the kernel image of a kernel version after 0.12.0.
4. Only then the kernel removes its copy of the workbench, once a bundled studio replaces a package
   installed by hand.

## Alternatives considered

- **Keep the current split:** the kernel repository would keep code that only the studio uses.
- **The studio active in every tenant:** module sources would end up in business tenants, and its
  room, profiles and types would stay there for good.
- **Bundled, but activated by hand:** every new development tenant would need a manual step before
  the studio can be used.
- **`i3cm studio` as a program of this repository:** the kernel image has no way yet to ship
  programs from module repositories.

## Consequences

- Kernel and studio release independently; the kernel image pins a studio package.
- The kernel must offer what the module's browser code needs from the frame.
- Until a kernel image bundles the studio, [0007](0007-workbench-as-kernel-component.md) stays in
  force for `0.3.x`; then it is superseded by this record.
- The documentation of `i3cm studio` stays with the command in the kernel; the command is part of
  kernel 0.13 as well.
- State of the delivery: step 1 is `0.3.1`. Step 2 is in kernel 0.12.2: the frame exports the
  helpers for tool pages from `@i3cm/ui` and types its three components, at most 2 source checks
  run at a time per tenant, and a module can be mandatory in development tenants only and name its
  smallest kernel. The pre-release `0.4.0-pre.1`, built for kernel 0.12.6, brings the workbench as
  the module's code and is active by itself in development tenants; it is still installed by hand.
  `0.5.0-pre.1` followed for kernel 0.13.0-alpha.1, `0.5.0-pre.2` and `0.5.0-pre.3` for
  0.13.0-alpha.3, `0.5.0-pre.4` for 0.13.0-beta.1; there was no release `0.4.0`. Step 3 is complete
  once a kernel image bundles the studio.
