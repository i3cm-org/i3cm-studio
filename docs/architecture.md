# Architecture

## The parts

The studio is made of four parts. Only the first lives in this repository.

| Part | Where | What it does |
|---|---|---|
| The module `studio` | this repository: `i3cm/`, `ops/` | types `studio:ModuleSource` and `studio:SourceFile`, room `studio`, profiles, aspect, texts, the page template, and two hooks that check the paths of source files |
| The workbench | kernel, browser component `<base-source-workbench>` | packages and types, editor, issues and class diagram on one page; saves files as objects |
| The source check | kernel, `POST /v1/catalog/check` | builds sources that are not installed with `typecat` and runs the server's catalog checker on them |
| The local tool | kernel, `i3cm studio` and `i3cm scaffold` | copies the files below `i3cm/` of a module repository into the tenant and back; writes scaffolds for the IDE |

The module brings the data model and the page; the kernel brings the general building blocks any
tool module could use. The page template `i3cm/ui/studio.html` only places
`<base-source-workbench>` and configures it with the studio's type names, the room and the check
URL.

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
   or nothing). It stops if a file in the tenant was changed since the last load or save.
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
- `checkUnique` (when the order commits) refuses a second file with the same path in the same
  module.

They are written in Rust and run as a WebAssembly component inside the kernel. Details:
[developer/operations-and-hooks.md](developer/operations-and-hooks.md).

## What the studio does not do

- It does not put the types of a module under development into force in the tenant. To try a
  module with data, build its package, install it and activate it in a development tenant.
- It does not run the code of the module under development.

## Where it runs

The module declares `developmentOnly: true`: a tenant administrator can activate it only in a
development tenant, and only an operator who allows development tenants can create one (see
[operator/README.md](operator/README.md)).

## Planned

For the next kernel version (0.12) the design under review moves the workbench out of the kernel
into this repository, as browser code of the module, and brings the studio back into the kernel
image as a signed package like the other bundled modules. The kernel would keep the general
building blocks (editor, diagram, issue list, a neutral source check) and the local tool. Whether
the studio then stays limited to development tenants is open. None of this is built yet.
