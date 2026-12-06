# The studio module

## Purpose

The studio lets a module developer, or a tenant administrator building a customizing module,
work on the declarative part of an i3cm module in a development tenant:

* **Edit:** below, three columns. Left the packages of the catalog (the module being edited is
  writable, all others read only) with their types, aspects, profiles and rooms, and their
  operations, hooks, schedules, named filters and carriers (these open `module.ts` at the
  declaration). In the middle the editor, switching between *type* (`i3cm/types/`,
  `i3cm/module.ts`), *aspect* (`i3cm/aspects/`) and *view* (`i3cm/ui/<ns>.html`), each with its
  own background. Right the issues of the TypeScript compiler, `typecat` and the server's catalog
  checker; choosing one opens the place.
* **UML:** above, a simplified class diagram of the catalog. Its context menu shows referenced or
  referencing types; from the editor a type can be shown there to set a reference to it.
* **Load and save:** the sources are the files below `i3cm/` of the module repository. The local
  program copies them into the tenant and back, without merging.

## Activation

The module declares `developmentOnly: true`: the tenant administrator can activate it only in a
development tenant, which the operator must allow for the instance. Activation creates the room
`studio` and the profiles:

| Profile | Rights |
|---|---|
| `studio:viewer` | read modules under development and their files |
| `studio:developer` | also create, change and delete them (includes `studio:viewer`) |

The source check of the server is available to whoever may write `studio:SourceFile`.

## Types

```ts
@ns("studio")
export class ModuleSource {
  @unique name!: string;        // module name, as in i3cm/module.ts
  revision?: string;            // repository state when loaded, e.g. `git describe`
  loadedAt?: DateTime;
  savedAt?: DateTime;
}

@ns("studio") @hasContent()
export class SourceFile {
  @partOf module!: Ref<ModuleSource, "files", "0..n">;
  @indexed path!: string;       // relative to i3cm/, e.g. "types/sources.ts"
  diskHash?: string;            // SHA-256 of the file on disk at the last load or save
}
```

The content of a `SourceFile` is the file itself, so every source file is also a file in the
mounted file system and can be edited there. Name and required modules of a module live only in
its `module.ts`; versions come from tags in the module repository.

## Module code

`ops/` holds the module's code, a WebAssembly component written in Rust. `i3cm/module.ts` declares
its two operations and the hooks that run them on `studio:SourceFile`:

| Operation | Phase | Rule | Error (status) |
|---|---|---|---|
| `checkPath` | before | `path` is a path inside `i3cm/` | `studio.bad_path` (422) |
| `checkUnique` | commit | `path` is unique within the module | `studio.duplicate_path` (409) |

`checkPath` runs on create and update, `checkUnique` on create, update and on linking a file to
its module.

A path is relative to `i3cm/` and uses `/` as separator. It is not empty, has no leading slash, no
empty part, no part `.` or `..`, no hidden part (starting with `.`), no backslash and no control
character, and at most 512 characters. `checkPath` looks only at operations that set `path`.
`checkUnique` looks at the state at the end of the order and skips a file that has no module yet.
Known limits: the check runs at the end of each order and there is no database constraint behind
it, so two orders running at the same time that add the same path to the same module can both
pass. The kernel runs no hooks on a type for an `attach` operation (attaching the type
`studio:SourceFile` to an existing object), so neither check runs then; files written through the
workbench and `i3cm studio load` are created, not attached.

Both errors carry `params` and a `hint`: `studio.bad_path` names `path` and `problem`,
`studio.duplicate_path` names `path`, `module` and the ids of the `others`. `problem` is one of
`empty`, `too long`, `absolute`, `backslash`, `control character`, `empty part`, `dot part` and
`hidden part`.

The rules are plain functions in `ops/src/rules.rs`, tested on the host; `ops/src/lib.rs` connects
them to the kernel's interface (`ops/wit/module.wit`).

## Aspect `studio:sources`

Modules under development with a folder `files` (copying a file into it creates a source file)
and a tab listing path and size of each file.

## The studio page

`i3cm/ui/studio.html` holds the page template `data-page="studio"`. It consists of the core's
`<base-source-workbench>`, configured with the type names above and the check URL
`/v1/catalog/check`; the core's UI documentation describes the component.

## Working with a repository

In the module repository (recognised by `i3cm/module.ts`), after `i3cm-init` for the development
tenant:

```sh
i3cm studio load      # tenant := files below i3cm/
i3cm studio status    # per file: same, changed in tenant, changed on disk, ...
i3cm studio save      # files below i3cm/ := tenant
```

Each command stops instead of throwing away changes the other side made since the last load or
save; `--force` goes on. Commit with git as usual and tag a version; the CI builds the package
from the repository.

Scaffolds for the IDE: `i3cm scaffold ops --lang rust` (module code as a WebAssembly component,
one branch per operation declared in `module.ts`), `i3cm scaffold ui [--code]` (one template per
aspect and node type; with `--code` also the entry of the browser code) and
`i3cm scaffold worker --lang rust NAME` (a worker in `workers/NAME/`).

## Tests and package

```sh
node --test test/*.test.mjs      # structure of the repository, including hooks and operations
cd ops && cargo test             # the rules of the module code
```

The package is built with the core's `pack.mjs` from a core checkout (`$KERNEL`):

```sh
rustup target add wasm32-wasip2          # once
(cd $KERNEL/tools/typecat && npm ci)     # once
cd ops && cargo build --release --target wasm32-wasip2 && cd ..
node $KERNEL/tools/typecat/pack.mjs $KERNEL/types . \
     --wasm ops/target/wasm32-wasip2/release/i3cm_studio.wasm --version X.Y.Z --out dist
```

`X.Y.Z` is the package version, for example `0.3.0`.

`.github/workflows/ci.yml` checks every push with the shared workflows of the organization: the
tests of this repository (`node --test`), `cargo fmt`, clippy, `cargo test` and the component build
in `ops/`, and `typecat` against the kernel tag named there. On a tag `v*` it also packs the module
with the version taken from the tag (`v0.3.0` gives `0.3.0`); a release job on a GitHub-hosted
runner signs the package and publishes it.

## Not part of the studio

The studio does not put the types of a module under development into force in the tenant; to
try a module with data, build its package, install it and activate it in a development tenant.
It does not run the code of the module under development.
