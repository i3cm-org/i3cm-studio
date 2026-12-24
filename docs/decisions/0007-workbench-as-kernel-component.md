# 0007 — The source workbench is a general component of the kernel

- Status: accepted (for `0.3.x`; to be superseded by [0008](0008-studio-leaves-the-kernel-repository.md) with the first studio bundled in a kernel image; no longer used from `0.4.0-pre.1` on)
- Date: 2026-11-27

## Context

The studio page needs an editor with highlighting, a class diagram, an issue list and a component
that puts them together over source files stored as objects. Modules bring page templates; the
user interface around them is the kernel's frame. Other tool modules may need the same building
blocks.

## Decision

1. The editor, the diagram, the issue list and the workbench that combines them are components of
   the kernel's user interface (`<base-code-editor>`, `<base-source-workbench>` and others).
2. The workbench is configured by attributes: container type, file type, path attribute, reference,
   room and check URL. It knows nothing of the studio's types.
3. The studio module brings only the page template that places the workbench.

## Alternatives considered

- **The whole page as browser code of the studio module:** at the time modules brought templates,
  not components; the building blocks would not have been available to other modules.

## Consequences

- Changes to the workbench are kernel changes and follow the kernel's releases.
- Any module with files stored as objects can use the same page.
- From `0.4.0-pre.1` on the studio brings its own workbench (see
  [0008](0008-studio-leaves-the-kernel-repository.md)); the kernel's component stays in kernel
  0.12.6 for `0.3.x` and is removed by a later kernel.
