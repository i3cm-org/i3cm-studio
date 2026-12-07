# Changelog

All notable changes to the studio module. The module has its own version numbers (SemVer); they do
not follow the kernel's. Each version names the kernel it is built for; see
[docs/decisions/0010](docs/decisions/0010-module-versions-count-on-their-own.md) and
[docs/developer/build-and-test.md](docs/developer/build-and-test.md#kernel-version).

## Unreleased

- Both types, `studio:ModuleSource` and `studio:SourceFile`, carry `@noFreeze`: the kernel refuses
  to freeze a module under development or one of its files (`object.no_freeze`). Needs kernel
  0.12.0 or later. Sources frozen under `0.3.x` stay frozen. See
  [decision 0011](docs/decisions/0011-sources-are-never-frozen.md).

## 0.3.1

Built for kernel 0.12.0. Until that tag exists, the CI checks the module world and the
declarations (`typecat`) against the kernel's `main` branch.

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
