# Architecture

## The parts

The studio is made of four parts. The first two live in this repository.

| Part | Where | What it does |
|---|---|---|
| The module `studio` | this repository: `i3cm/`, `ops/` | types `studio:ModuleSource` and `studio:SourceFile`, room `studio`, profiles, aspect, icons, texts, the page `main`, and two hooks that check the paths of source files |
| The workbench | this repository: `i3cm/ui/studio.ts`, `i3cm/ui/sources.ts` (browser code of the module, `<studio-workbench>`) | packages and types, editor, issues and class diagram on one page; saves files as objects |
| The source check | kernel, `POST /v1/catalog/check` | builds sources that are not installed with `typecat` and runs the server's catalog checker on them; at most 2 checks at a time per tenant and 4 per instance |
| The local tool | kernel, `i3cm studio` and `i3cm scaffold` | copies the files below `i3cm/` of a module repository into the tenant and back; writes scaffolds for the IDE |

The module brings the data model, the page and the workbench; the kernel brings the general
building blocks any tool module can use: the frame's `<base-code-editor>`, `<base-diagram>` and
`<base-issue-list>`, the helpers of `@i3cm/ui` for tool pages (`packages`, `fromCheckApi`,
`positionOf`, `modeOf`, `languageOf`, `referenceSnippet`) and the source check. The browser code
imports nothing but `@i3cm/ui` and its own files; the kernel's `typecat` checks it strictly and
`pack` translates it into the package (`ui/studio/studio.js`, `ui/studio/sources.js`). The page
template `i3cm/ui/studio.html` only places `<studio-workbench>`; the component knows the studio's
type names, room and check route itself.

**Until `0.3.1`** the workbench was the kernel's component `<base-source-workbench>`, configured by
the page template with these names ([decision 0007](decisions/0007-workbench-as-kernel-component.md)).
Kernel 0.12.6 still brings that component; `0.4.0-pre.1` no longer uses it, so on kernel 0.12.6 a
`0.3.1` package is expected to show the kernel's workbench (not tried) and a `0.4.0-pre.1` package
its own. A later kernel
removes its copy.

## Data model

A module under development is one `studio:ModuleSource`, named like the module in its
`i3cm/module.ts`. Each file below `i3cm/` is one `studio:SourceFile`: its `path` is relative to
`i3cm/`, its content is the file itself, and it is a part (`@partOf`) of its module. Because the
content is an ordinary object content, every source file also appears in the mounted file system
and can be edited there with any editor, with the same rights and versions as through the API.
Details: [developer/types.md](developer/types.md).

## Flow of a change

```
module repository (git)            development tenant
  i3cm/**  ── i3cm studio load ──▶  studio:ModuleSource + studio:SourceFile (one per file)
                                        │
                                        ├─ workbench in the browser: edit, check on every change
                                        │     └─▶ POST /v1/catalog/check (typecat + catalog checker)
                                        ├─ file system (FUSE), API: edit as files or objects
                                        │
  i3cm/**  ◀── i3cm studio save ──  current state of the files
  git commit, tag  ──▶  CI builds, packs and signs the package
```

1. `i3cm studio load` makes the tenant equal to the files below `i3cm/` on disk, in one order (all
   or nothing). It stops if a file in the tenant was changed since the last load or save. From
   kernel 0.12.1 on it creates new files in the module's room, so `studio:developer` is enough
   (on kernel 0.12.0 a `load` that creates files needed the guardian role, see
   [developer/studio.md](developer/studio.md#before-you-start)).
2. People and agents change the files in the tenant: in the workbench, through the file system or
   through the API. The workbench sends the unsaved state of all files to the source check after
   each change and shows every issue, not only the first.
3. `i3cm studio save` makes the disk equal to the tenant, only below `i3cm/`. It stops if a file on
   disk was changed since the last load or save.
4. The developer commits with git and tags a version; the CI builds the package from the
   repository.

Both directions copy whole states and never merge: git keeps the history, the tenant is a working
copy. `diskHash` on each file records the state of the disk at the last load or save, so either
side can tell when the other one changed (see [decision 0002](decisions/0002-copy-whole-states-never-merge.md)).

## Checks on the server

The hooks of the module run in the kernel on every write, whichever way the file comes in:

- `checkPath` (before create and update) refuses a path that is not a relative path inside
  `i3cm/`.
- `checkUnique` (once at the end of the transaction, for all changed files) refuses a second file
  with the same path in the same module.

They are written in Rust and run as a WebAssembly component inside the kernel. Details:
[developer/operations-and-hooks.md](developer/operations-and-hooks.md).

## What the studio does not do

- It edits files, not a model: the class diagram is derived from the catalog the server builds and
  stores nothing but what is shown in the browser.

- It does not put the types of a module under development into force in the tenant. To try a
  module with data, build its package, install it and activate it in a development tenant.
- It does not run the code of the module under development.

## Where it runs

The module declares `mandatory: "development"` and `developmentOnly: true`: the kernel activates it
by itself in every development tenant (a new one from its creation, an existing one at the module
sync after the next start) and in no other tenant, where activating it is refused. Only an
operator who allows development tenants can create one (see [operator/README.md](operator/README.md)).
The package names its smallest kernel, `minKernel` `0.13.0`; older kernels refuse it. Up to
`0.3.1` the studio was activated by hand in a development tenant.

Being active is not being visible: the page `main` is declared for holders of `studio:viewer`
(included in `studio:developer`), and the profiles are assigned per person (see
[tenant-admin/README.md](tenant-admin/README.md)).

## Planned

Decided ([decision 0008](decisions/0008-studio-leaves-the-kernel-repository.md), accepted): the
studio leaves the kernel repository and comes back into the kernel image as a package of its own.

1. Done with `0.4.0-pre.1`: the workbench is browser code of this module, with its tests. The
   kernel keeps the general building blocks (editor, diagram, issue list, a source check for
   development tenants that is not tied to the studio's types).
2. Done with `0.4.0-pre.1`: the studio is active by itself only in development tenants, and never
   in other tenants. Kernel 0.13.0-alpha.1 does not bundle it yet; the package is installed by hand.
3. The local tool `i3cm studio` stays part of the kernel's program for kernel 0.12.
4. Any signed-in account of a development tenant may call the source check (from kernel 0.12.0
   on), and the kernel limits how many checks run at the same time (from kernel 0.12.2 on).

Still to come, in this order: `0.4.0`, bundled with the image of a later kernel version; only then
the kernel removes its copy of the workbench, once a bundled studio replaces a package installed by
hand. The editor's backgrounds are planned to take the module's colors from the tenant's color
scheme.
