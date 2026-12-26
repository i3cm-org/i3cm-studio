# Working with the studio

The studio lets a module developer, or a tenant administrator building a customizing module, work
on the declarative part of an i3cm module in a development tenant. Module code (operations, hooks)
is written in a classic IDE; the local `i3cm` program creates scaffolds for it.

## Before you start

- A development tenant (below). From `0.4.0-pre.1` on the studio is active there by itself, once
  its package is installed on the instance (see [../operator/README.md](../operator/README.md));
  nobody activates it.
- The profile `studio:developer` for you, or `studio:viewer` to read only (see
  [../tenant-admin/README.md](../tenant-admin/README.md)). Active is not visible: without a
  profile of the studio the server does not list its page for you, and you cannot read the
  modules in the room `studio`. In a fresh tenant the administrator assigns the profile first,
  also to themselves.
- The local tool `i3cm` of the kernel, set up with `i3cm init` for that tenant, or registered per
  repository (below).
- A module repository: a directory with `i3cm/module.ts`.

This page describes the package `0.5.0-pre.4`, a pre-release built for kernel 0.13.0-beta.1;
older kernels refuse it. Where `0.3.1` on kernel 0.12.0 behaves differently, the page says so.

**`0.3.1` on kernel 0.12.0:** `i3cm studio load` with new files (always the case on the first
`load` of a module) needs an account with the guardian role, such as `base:admin`, because that
kernel's `load` creates new files without naming their room; with `studio:developer` alone the
order fails with `rights.denied` and changes nothing. From kernel 0.12.1 on `load` creates new
files in the module's room, and `studio:developer` is enough.

## Development tenants

The studio runs only in development tenants. A tenant is a development tenant from its creation
on, or after an operator switched it, for good (from kernel 0.12.4 on). The kernel has two
switches: `I3CM_ALLOW_DEVELOPMENT=true` allows development tenants, and
`I3CM_ALLOW_UNSIGNED_PACKAGES=true` (which needs the first) also lets the instance install module
packages without a trusted signature, with a warning, so packages you build by hand for your own
modules can be installed there. The studio's own package is signed by the organization, whose key
the kernel carries from 0.12.4 on, so it needs only the first switch.

- **With the start tool** ([i3cm-start](https://github.com/i3cm-org/i3cm-start)),
  `up single --development` starts a development instance and creates a development tenant (`dev`
  by default). The start tool sets the switches itself; do not set them by hand. How it installs
  a package you have is described there.
- **Without the start tool**, the operator sets `I3CM_ALLOW_DEVELOPMENT=true` (and, for your own
  unsigned packages, `I3CM_ALLOW_UNSIGNED_PACKAGES=true`) for the server and creates development
  tenants with `i3cm-server init-tenant <name> --development` (see
  [../operator/README.md](../operator/README.md)).
- **Later, in a running instance:** an operator switches an existing tenant to a development
  tenant with `i3cm-server set-development <tenant> --confirm <tenant>` or the operator route
  `PUT /v1/operator/tenants/{id}/development`. There is no way back. The switch activates the
  studio in that tenant at once. The studio offers no page and no command for this; the kernel's
  [operator documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/tenants-and-modules.md#development-tenants)
  describes it.

On kernel 0.12.0 (`0.3.1`) one switch, `I3CM_ALLOW_DEVELOPMENT`, did both, and tenants could not be
switched later.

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
tenants the check is refused. Each check is bounded in size and time, and from kernel 0.12.2 on at
most 2 checks run at the same time per tenant and 4 per instance; one more is answered with
`429 check.busy` (the workbench's answer to that is below).

## The studio page

The studio declares one page, `main` at the level `work` (a button in the header, titled
"Studio"), for holders of `studio:viewer`; `studio:developer` includes it. The server lists it so
in `GET /v1/ui/pages`. The frame of kernel 0.13 offers only the pages on that list. (The frame of kernel
0.12.6 did not read it yet and showed the button to every account that loads the studio's template
file.) A reader sees the workbench but cannot write; the server decides every
request.

The page shows the studio's workbench, `<studio-workbench>`, browser code of this module:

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
  on screen. When the check is busy (`429 check.busy`), the last issues stay, a hint above them
  says so, and the check is tried again after 2 seconds, at most three times; then the hint stays
  until the next change checks again. When the server has no source check (`404` or `405`), a
  hint says so and the diagram shows the installed catalog.
* **Save:** uploads each changed file through the kernel's upload (`POST /v1/upload-tokens`, then
  one request per file) and attaches the pickup tickets in one order (all or nothing). The
  workbench sets no size limit of its own; only the limits of the upload apply. Tickets of a save
  that failed are released (`POST /v1/tickets/release`). A new file is created in the
  first room its module names (`rooms` of the module, read with `GET /v1/objects/{id}`), linked to
  its module and filled in one order; deleting a file is an order too. If you may read none of the
  module's rooms, the workbench creates no file and says so. A new file's text goes through the
  upload as well. *New module* creates the module in the
  room `studio`, or nothing if that room is not readable for you; the name follows the rule of
  `i3cm scaffold` (a letter, then letters, digits, `_` or `-`, at most 64 characters).
* **Refused writes:** when the kernel refuses an order because a file is locked by someone else
  (`lock.held`) or frozen (`object.frozen`), the workbench names the file and the reason; the
  order changed nothing. If the whole module is locked, no file of it can be saved, created or
  deleted, and the workbench names the module.
* **Pickers:** module and file are chosen from a list sorted by name with a search field, which
  finds the entries that contain every word typed. Arrow down goes into the list, Enter takes the
  only hit, Escape clears the text and then closes. The page opens with the first module; the file
  picker lists the files of the current mode, a ● marks unsaved changes.
* **Opening a module** reads the module, its files and their contents first and shows them only
  then. If anything fails, the module open before stays open, with its files and unsaved changes,
  and the picker shows it. A file whose content cannot be read is never shown as empty; only a file
  without any content yet (`content.none`) opens empty.

Lists are read in pages of 500, each object once by its id. The texts of the workbench are in
English and German. The module's color starts at number 15 of the tenant's color scheme. The
aspect `studio:sources` gives modules and files the studio's icons; the kernel carries them in the
catalog, but kernel 0.12.6 shows such icons only in default views, which the studio's types do not
declare, and its tree shows no icons yet, so they are not visible there yet.

**`0.3.1`** used the kernel's component `<base-source-workbench>` on the page `studio`, configured
with the studio's names in the page template; the kernel's
[UI documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/ui.md) describes
it. Kernel 0.12.6 still brings that component (a `0.3.1` package on kernel 0.12.6 is not
tried); a later kernel removes it. The studio's own workbench does what the kernel's did, plus the room of new files,
the messages for refused writes and the handling of a busy or missing check.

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
  without git). New files go to the module's room. A new module is created by its first `load`
  (in the room `studio`), or with *New module* in the workbench.
- **A file something refers to is not deleted** (from kernel 0.13.0-beta.1 on): when a live object, such as
  a task, refers to a file that `load` or the workbench would delete, the kernel refuses the order with 409
  `object.referenced`. `load` is one order, so nothing of it is loaded. Remove the reference first
  (`GET /v1/objects/{id}/blockers` lists what refers to the file), then load again.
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
- Up to kernel 0.13.0-alpha.1 the `load` of the local tool sends the content of a file inline in the
  order, limited to 1 MiB per file; a larger file fails the whole order with
  `content.inline_too_large`, and nothing is changed. The tool of a later kernel uploads the files
  first, as the workbench does when saving, and takes files up to 64 MiB.
- The upload goes through the frame's `api()`, which treats every 401 as the end of the session.
  An upload refused with 401 for its own reasons (an account deactivated or a tenant purged within
  the hour of the upload token) therefore signs the person out instead of naming the upload error.
  Releasing the tickets of a failed save is best effort: a ticket whose release fails counts
  against the upload limits until it expires after a day.

**Files that also lie in the root room.** On kernel 0.12.0 a guardian's `load` filed each new file
in the root room as well as in `studio`. The second placement grants nothing (no profile of the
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
