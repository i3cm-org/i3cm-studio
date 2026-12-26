# Changelog

All notable changes to the studio module. The module has its own version numbers (SemVer); they do
not follow the kernel's. Each version names the kernel it is built for; see
[docs/decisions/0010](docs/decisions/0010-module-versions-count-on-their-own.md) and
[docs/developer/build-and-test.md](docs/developer/build-and-test.md#kernel-version).

## 0.5.0-pre.4 — 2026-12-26

Built for kernel 0.13.0-beta.1; older kernels refuse it (`minKernel` 0.13.0-beta.1). For kernels
0.13.0-alpha.3 and 0.13.0-alpha.4 use `0.5.0-pre.3`. **Pre-release, not for production.**

- **Sources are not cloned:** kernel 0.13.0-beta.1 can clone objects. A module under development and
  its files carry `@notClonable`; the kernel refuses to clone them (409 `object.no_clone`).
- **Search in the pickers** of the workbench: the module and the file are chosen from a list with a
  search field (the frame's `<base-search-slot>`). It finds entries that contain every word typed.
- **Lock message:** from this kernel on the workbench names the module when someone else has the
  whole module locked; the kernel's answer then names it to whoever may read the module.
- **Message after deleting:** deleting a file clears the message of an earlier refused attempt.
- **Known limit:** the kernel no longer deletes a file a live object refers to, such as a task (409
  `object.referenced`); `i3cm studio load` then loads nothing. See
  [docs/developer/studio.md](docs/developer/studio.md).
- **Upgrading from `0.5.0-pre.3`:** first the kernel to 0.13.0-beta.1, then install over it; there is
  nothing to migrate.

## 0.5.0-pre.3 — 2026-12-25

Built for kernel 0.13.0-alpha.3 like `0.5.0-pre.2`; older kernels refuse it. **Pre-release, not for
production.**

- **Faster check of unique paths:** `checkUnique` asks for each path once per call instead of once
  per changed file, and reads the files with that path in one query instead of one by one. Before,
  an order that adds a `module.ts` to each of many modules read all of them once per module: with 60
  modules it could run into the kernel's limit of 10 s and fail with `module.timeout`. What is
  refused does not change.
- **Lock message:** saving or deleting a file while someone else has its whole module locked names
  the module if the kernel's answer names it, otherwise the file as before. Kernels up to
  0.13.0-alpha.4 mostly name the file.
- **Module picker** of the workbench: sorted by name.
- **Title of the aspect:** the tree shows "Module sources" (German "Modulquellen") instead of
  `studio:sources`.
- **Docs:** the limit of 1 MiB per file for `i3cm studio load` applies only to the local tool of
  kernels up to 0.13.0-alpha.1; later ones take files up to 64 MiB.
- **Upgrading from `0.5.0-pre.2`:** install over it; there is nothing to migrate.

## 0.5.0-pre.2 — 2026-12-25

Built for kernel 0.13.0-alpha.3; older kernels refuse it (`minKernel` 0.13.0-alpha.3). For kernel
0.13.0-alpha.1 use `0.5.0-pre.1`, for kernel 0.12 `0.4.0-pre.4`. **Pre-release, not for production.**

- **Icon of the page:** the page `main` names an icon of its own, `studio.svg`, for its row in the
  sidebar planned for kernel 0.13. From 0.13.0-alpha.3 on the kernel's `typecat` refuses a `work` page
  without one (`page.no_icon`); the one of 0.13.0-alpha.1 refuses the field itself
  (`page.unknown_field`), so this version builds only against 0.13.0-alpha.3 or later.
- **Upgrading from `0.5.0-pre.1`:** first the kernel to 0.13.0-alpha.3, then install over it; there
  is nothing to migrate.

## 0.5.0-pre.1 — 2026-12-24

Built for kernel 0.13.0-alpha.1; kernels before 0.13 refuse it (`minKernel` 0.13.0). For kernel 0.12
use `0.4.0-pre.4`. **Pre-release, not for production.**

- **Unique paths are checked once per transaction:** `checkUnique` is a transaction hook and gets
  all changed files at once, instead of running once per file when the order commits. It reads as the
  module's new carrier `studio:system` (profile `studio:checker`, read only), so it also finds a
  file the caller cannot read. `studio.duplicate_path` names the changed file in `params.file`;
  `params.others` and `params.module` are gone.
- **The module's operations run from its hooks only** (`hookOnly`); a request to
  `checkPath` or `checkUnique` is refused.
- **Upgrading from `0.4.0-pre.4`:** first the kernel to 0.13.0-alpha.1, then install over it; there
  is nothing to migrate. The module sync creates `studio:system` in every tenant where the studio is
  active, with the right to read sources in every room. That kernel has no way back to 0.12: take a
  backup before its first start and read its upgrade notes.

## 0.4.0-pre.4 — 2026-12-24

Built for kernel 0.12.6, like `0.4.0-pre.3`. **Pre-release, not for production.**

- **New file in a locked module:** when the kernel refuses a new file because its module is locked
  (`lock.held`), the workbench names the module and says that nothing was changed, in the user's
  language, instead of showing only the kernel's text.

## 0.4.0-pre.3 — 2026-12-20

Built for kernel 0.12.6, like `0.4.0-pre.2`. **Pre-release, not for production.**

- **The workbench cleans up when it is removed from the page:** the delayed check, the retry of a
  busy check and a check still under way or started late (by a module still opening) no longer
  act on a removed workbench, and it no longer leaves its page-leave hook behind. Put back, it
  keeps its state, hooks in again and checks again.
- **New module:** with unsaved changes the workbench asks whether to discard them before it asks
  for the name. A server that confirms an order without naming the new object gets a translated
  message instead of an English one.

## 0.4.0-pre.2 — 2026-12-20

Built for kernel 0.12.6, like `0.4.0-pre.1`. **Pre-release, not for production.**

- **Saving goes through the kernel's upload:** the workbench uploads each changed or new file
  (`POST /v1/upload-tokens`, one upload per file) and attaches the pickup tickets with the
  `content` operation of one order, instead of sending the text inline. Files larger than 1 MiB
  are saved like any other; the message for `content.inline_too_large` is gone. Tickets of a save
  that failed are released. `i3cm studio load` is a command of the kernel and keeps its limit
  until the kernel changes it.
- **Opening a module is all or nothing:** the module, its files and their contents are read before
  anything is shown. A failed switch leaves the module open before, its files and the picker as
  they were, so a new file can no longer land in a module the picker does not show.
- **A content that cannot be read is no longer shown as an empty file** (saving it would have
  overwritten the real text): opening the module fails with the error instead. Only a file
  without content yet (`content.none`) opens empty.

## 0.4.0-pre.1 — 2026-12-16

Built for kernel 0.12.6: the CI checks the module world, the declarations (`typecat`) and the
browser code against the kernel's tag `v0.12.6`. **Pre-release, not for production:** published
as a pre-release for trying the studio on kernel 0.12.6 before `0.4.0`.

- **Needs kernel 0.12.6 or later.** The package names its smallest kernel version (`minKernel`
  `0.12.6`); kernel 0.12.6 and later refuse to install it on an older kernel
  (`module.kernel_too_old`). Kernels before 0.12.2 do not know that field, but they refuse the
  package anyway, because they read `mandatory` only as true or false. Do not install it by hand
  on an older kernel.
- **Active by itself in development tenants:** `mandatory: "development"` next to
  `developmentOnly: true`. The kernel activates the studio in every development tenant, in a new
  one from its creation and in an existing one at the module sync after the next start, and in no
  other tenant; activating it there is still refused with `module.development_only`. Nothing has
  to be activated by hand any more. People still need a profile of the studio to see the page.
- **The workbench is code of the module:** `<studio-workbench>` (`i3cm/ui/studio.ts`, with its
  helpers in `i3cm/ui/sources.ts`) replaces the kernel's `<base-source-workbench>` on the studio's
  page. It is built from the frame's `<base-code-editor>`, `<base-diagram>` and `<base-issue-list>`
  and the helpers `@i3cm/ui` exports for tool pages, and does what the kernel's component did,
  with these changes:
  - a new file lies in the first room its module names (`rooms[0]`); a module whose rooms the
    reader cannot read gets no new file, with a message, and a new module is created only in the
    room `studio`;
  - `lock.held`, `object.frozen` and `content.inline_too_large` show as a message with the path of
    the file; nothing is changed;
  - when the source check is busy (`429 check.busy`), the last issues stay, a hint says so, and
    the check is tried again after 2 seconds, at most three times; then the hint stays until the
    next change checks again;
  - when the server has no source check (`404` or `405`), a hint says so instead of an empty list;
  - its texts are in English and German;
  - it keeps diagram layouts in the browser under its own key (`studio-wb:<module>`), so layouts
    saved with the kernel's workbench are not taken over.
- **Page `main` at the level `work`**, declared in `module.ts` for holders of `studio:viewer`
  (included in `studio:developer`), titled by `studio-page-main`. Kernel 0.12.6 lists it so in
  `GET /v1/ui/pages`; its frame does not read that list yet and still shows the page button to
  every account that loads the studio's template file (the server checks every request).
- **Color and icons:** start number 15 in the tenant's color scheme; icons for modules and source
  files (`i3cm/ui/icons/`), given in the aspect `studio:sources`, with icon weights 100 and 50.
- **Sources are never frozen:** both types, `studio:ModuleSource` and `studio:SourceFile`, carry
  `@noFreeze`; the kernel refuses to freeze a module under development or one of its files
  (`object.no_freeze`). Sources frozen under `0.3.x` stay frozen. See
  [decision 0011](docs/decisions/0011-sources-are-never-frozen.md).
- **Upgrading from `0.3.1`:** install over it on kernel 0.12.6. Types, profiles, hooks and the
  room are unchanged; modules, files and assignments stay. After the next start the studio is
  active in every development tenant.
- Tests: the browser code against the kernel's frame (its test DOM, its fake API and its three
  components; `I3CM_FRAME_UI`), the helpers with a table of valid and invalid module names, the
  catalog part as `typecat` builds it (page, color, icons, icon weights, `mandatory` exactly
  `"development"`, `minKernel`), and the refusals of a foreign tag, a foreign import, an icon
  with a script and a page without its template.

Known limits:

- Kernel 0.12.6 does not bundle the studio yet: the package is installed by hand. Its frame
  still brings the kernel's `<base-source-workbench>`, which this package no longer uses.
- The content of a source file is sent inline and is limited to 1 MiB per file.
- The editor's backgrounds for aspects and views are fixed colors, not yet colors of the tenant's
  color scheme.

## 0.3.1 — 2026-12-07

Built for kernel 0.12.0: the CI checks the module world and the declarations (`typecat`) against
the kernel's tag `v0.12.0`.

- Same types, profiles, hooks and page as `0.3.0`. The module code still uses the module world
  `i3cm:module@0.6.6`, which kernel 0.12.0 keeps for modules built against it.
- The package is signed by the CI on the tag. Kernel 0.12.0 does not carry the organization's key
  and the key is not published yet, so the normal way is a development instance, which installs
  the package with a warning. A key given later as a trusted key must be set for the server
  permanently, because the server checks installed modules again at every start.
- Upgrading from `0.3.0`: install over it; types, profiles, hooks and the room are unchanged, and
  there is nothing to migrate.
- Documentation for kernel 0.12.0: assigning the profiles under rights per room; the source check
  is open to any signed-in account of a development tenant (from kernel 0.12.0 on); development
  tenants and unsigned packages still share one switch, `I3CM_ALLOW_DEVELOPMENT`. A separate
  switch for unsigned packages, switching an instance to development mode later and the built-in
  organization key are planned for a later 0.12 release of the kernel.
- Tests: the version in `ops/Cargo.toml` matches this file; `ops/wit/module.wit` matches the
  kernel's copy of the world; no internal names in the repository.

Known limits:

- `i3cm studio load` creates new source files without naming their room. On kernel 0.12.0 this
  fails with `rights.denied` for a developer without the guardian role (also the first `load` of a
  module), and for a guardian each new file is also filed in the root room. Developers can create
  modules and new files in the workbench instead (read from the code, not yet tried). It works as intended only with a kernel in which `i3cm studio load` names the
  room of new files.
- The content of a source file is sent inline and is limited to 1 MiB per file; the kernel refuses
  larger files with `content.inline_too_large`.
- The kernel's source check has no limit on the number of checks running at the same time.

## 0.3.0

Built for kernel 0.11: against the kernel's default branch at the time, around `v0.11.1` (the CI
named `v0.11.1` explicitly only after the tag).

- Module code (`ops/`, Rust, WebAssembly component against `i3cm:module@0.6.6`): the hooks
  `checkPath` (a source file's path stays inside `i3cm/`) and `checkUnique` (paths are unique
  within a module).
- CI packs the module on a tag. The signing key was not yet configured, so the package was not
  signed and not published.

## 0.2.0

Built for kernel `v0.8.3`, the kernel release its end-to-end test ran with.

- Not released as a module package and never tagged in this repository: the work of this
  milestone, `i3cm studio register` (server and tenant per repository), was delivered inside the
  kernel's local tool.

## 0.1.0

Built for kernel `v0.7.0`.

- Declarative part of the studio: the types `studio:ModuleSource` and `studio:SourceFile`, the
  profiles `studio:viewer` and `studio:developer`, the room `studio`, the aspect `studio:sources`,
  translations and the page `studio` with the kernel's source workbench.
- Only for development tenants (`developmentOnly`).
- Developer documentation and structure tests.
