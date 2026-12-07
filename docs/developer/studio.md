# Working with the studio

The studio lets a module developer, or a tenant administrator building a customizing module, work
on the declarative part of an i3cm module in a development tenant. Module code (operations, hooks)
is written in a classic IDE; the local `i3cm` program creates scaffolds for it.

## Before you start

- A development tenant with the studio active and the profile `studio:developer` for you (see
  [../tenant-admin/README.md](../tenant-admin/README.md)).
- The local tool `i3cm` of the kernel, set up with `i3cm init` for that tenant, or registered per
  repository (below).
- A module repository: a directory with `i3cm/module.ts`.
- **On kernel 0.12.0, for `i3cm studio load` with new files** (always the case on the first
  `load` of a module): an account with the guardian role, such as `base:admin`. `load` creates new
  files without naming their room, so the kernel checks `create` in the root room, where the
  studio's profiles give nothing; with `studio:developer` alone the order fails with
  `rights.denied` (`"art": "create"`, `"type": "studio:SourceFile"`) and changes nothing. A
  `load` that only changes or deletes files works with `studio:developer`. Ways around it: a
  guardian does the first `load` (and then takes the files out of the root room, see
  [Loading and saving a repository](#loading-and-saving-a-repository)), or you create the module and its new files in the workbench on
  the page `studio`, which passes the room `studio` when it creates a file (read from the code,
  not yet tried). A kernel in which `i3cm studio load` names the room of new files removes this
  limit.

This page describes the package `0.3.1`, built for kernel 0.12.0.

## Development tenants

The studio runs only in development tenants. A tenant is a development tenant from its creation
on. The same setting that allows development tenants also lets the instance install module
packages without a trusted signature, with a warning, so packages you build by hand for your own
modules can be installed there.

- **With the start tool** ([i3cm-start](https://github.com/i3cm-org/i3cm-start)),
  `up single --development` starts a development instance and creates a development tenant (`dev`
  by default). The start tool sets the switch itself; do not set it by hand. The mode is fixed at
  the first start.
- **Without the start tool**, the operator sets the environment variable
  `I3CM_ALLOW_DEVELOPMENT=true` for the server and creates development tenants with
  `i3cm-server init-tenant <name> --development` (see [../operator/README.md](../operator/README.md)).

**Not in kernel 0.12.0, planned for a later 0.12 release:** a separate switch for unsigned
packages, so that allowing development tenants no longer allows unsigned packages by itself, and
switching an existing instance to development mode later, with no way back. This page is updated
when the kernel provides them.

## Profiles and rooms

Rights in i3cm are granted per room. Both profiles of the studio name the fixed room `studio`, and
everything the studio stores lies there.

- An assignment **without a room** lies in the root room and makes the profile act in the room
  `studio`. Creating it needs the right to grant rights at the root room (a guardian such as
  `base:admin` has it). The carrier can then also read the root room itself.
- Whoever may grant rights only at the room `studio` assigns the profiles **at that room**; the
  rights on the studio's types are the same.
- An assignment at another room gives rights on the studio's types in that room only; it gives no
  access to the modules in the room `studio`.

[../tenant-admin/README.md](../tenant-admin/README.md) shows the calls.

**Source check.** From kernel 0.12.0 on, any signed-in account of a development tenant may
call the server's source check (`POST /v1/catalog/check`); it needs no profile of the studio. On
older kernels only guardians and accounts that may write `studio:SourceFile` may call it. In other
tenants the check is refused. Kernel 0.12.0 does not limit how many checks run at the same
time; each check is bounded in size and time.

## The studio page

The page `studio` shows the kernel's workbench:

* **Edit:** below, three columns. Left the packages of the catalog (the module being edited is
  writable, all others read only) with their types, aspects, profiles and rooms, and their
  operations, hooks, schedules, named filters and carriers (these open `module.ts` at the
  declaration). In the middle the editor, switching between *type* (`i3cm/types/`,
  `i3cm/module.ts`), *aspect* (`i3cm/aspects/`) and *view* (`i3cm/ui/<ns>.html`), each with its
  own background. Right the issues of the TypeScript compiler, `typecat` and the server's catalog
  checker; choosing one opens the place.
* **Diagram:** above, a simplified class diagram of the catalog. Its context menu shows referenced
  or referencing types; from the editor a type can be shown there to set a reference to it.
* **Check:** after each change the unsaved state of all files goes to the server's source check;
  every issue is listed, not only the first. While there are errors, the last good catalog stays
  on screen.
* **Save:** writes all changed files in one order (all or nothing). A new file is created, linked
  to its module and filled in one order; deleting a file is an order too.

The kernel's [UI documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/ui.md)
describes the component in full.

The files are ordinary objects with content, so they can also be edited in the mounted file system
(in the aspect `studio:sources`, see [types.md](types.md)) or through the API.

## Loading and saving a repository

In the module repository:

```sh
i3cm studio load      # tenant := files below i3cm/
i3cm studio status    # per file: state (below)
i3cm studio save      # files below i3cm/ := tenant (never ops/ or anything outside i3cm/)
```

- The repository is the nearest directory with `i3cm/module.ts`, from the working directory
  upwards (or from `-C <path>`).
- `load` makes the tenant equal to the disk in one order: it creates, changes and **deletes**
  source files in the tenant, and records `git describe --always --dirty` as `revision` (empty
  without git). A new module is created by its first `load` (on kernel 0.12.0 by a guardian, see
  [Before you start](#before-you-start)), or with *New module* in the workbench.
- `save` makes the disk equal to the tenant, only below `i3cm/`: it writes and **deletes** files
  there. It needs the module in the tenant (`load` first).
- Hidden files and directories (starting with `.`) and `node_modules` are neither loaded nor
  saved. Neither command writes through a symbolic link.
- Before reading or writing, the commands check that the token belongs to the configured tenant and
  that it is a development tenant.
- `load` stops when it would throw away changes made in the tenant since the last load or save,
  `save` when it would throw away changes made on disk (exit code 3 in both cases); `--force`
  goes on. `status` writes nothing; it starts with a line naming server and tenant and where they
  come from.

States in `status`:

| State | Meaning |
|---|---|
| same | tenant and disk have the content of the last load or save |
| changed in tenant | changed in the tenant since then |
| changed on disk | changed on disk since then |
| changed on both sides | changed on both sides |
| new in tenant | exists only in the tenant, was never on disk |
| deleted on disk | exists only in the tenant, was deleted on disk |
| only on disk | exists only on disk |

Known limits:

- Use one clone of a repository per tenant. Two clones of the same module against the same tenant
  are not told apart: a `load` from one clone does not count as a change in the tenant for the
  other, so a `save` from the other overwrites without a warning.
- `load` creates new source files without naming their room; only the module itself gets the room
  `studio`. On kernel 0.12.0 a new file then needs `create` in the root room: for a developer
  without the guardian role `load` fails with `rights.denied` as soon as it would create a file
  (see [Before you start](#before-you-start)), and for a guardian every new file lies in the root
  room as well as in `studio`. Loading works as intended only with a kernel in which
  `i3cm studio load` names the room of new files. Files changed or deleted by `load` are not
  affected.
- The content of a file is sent inline in the order and is limited to 1 MiB per file. The kernel
  refuses a larger file with `content.inline_too_large`; the order fails as a whole, so nothing is
  changed. How the command and the workbench show the message is not yet tried.

**Files that also lie in the root room.** The second placement grants nothing (no profile of the
studio gives rights in the root room), but it is not wanted. An account with the guardian role
takes such a file out of the root room by moving it from there to the room `studio`:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
     -d '{"room": "<id of the room studio>", "from": "<id of the root room>"}' \
     $SERVER/v1/objects/<file id>/move
```

`GET /v1/rooms` names the room `studio` and the root room with their ids; `GET /v1/objects/<file
id>` lists the rooms of a file in `rooms`. There is no command of its own for this.

Commit with git as usual and tag a version; the CI builds the package from the repository (see
[build-and-test.md](build-and-test.md)).

### One repository, one tenant

```sh
i3cm studio register --tenant acme-dev [--server https://dev.example.org] [--token-file token.txt]
i3cm -C ~/src/my-module studio status     # -C <path> instead of cd, as with git
```

`register` writes `.i3cm/studio.toml` with server and tenant into the repository (never a token;
a `token` key there is refused) and adds `.i3cm/` to `.gitignore`. With `--token-file` it stores
the token outside the repository, per server and tenant. When it has a token, it first checks that
the token belongs to the named tenant and that this is a development tenant; otherwise it writes
nothing. Environment
variables come first, then `.i3cm/studio.toml`, then the user's configuration. The kernel's
[tools documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/tools.md)
gives the full order and the token lookup.

## Scaffolds for the IDE

```sh
i3cm scaffold ops --lang rust            # ops/: WebAssembly component, one branch per operation in module.ts
i3cm scaffold ui [--code]                # i3cm/ui/<module>.html: one template per aspect and node type
i3cm scaffold worker --lang rust NAME    # workers/NAME/: a worker
```

A scaffold does not overwrite existing files unless `--force` is given (commit first).

## Not part of the studio

The studio does not put the types of a module under development into force in the tenant; to try
a module with data, build its package, install it and activate it in a development tenant. It does
not run the code of the module under development.
