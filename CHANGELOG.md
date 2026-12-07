# Changelog

All notable changes to the studio module. The module has its own version numbers (SemVer); they do
not follow the kernel's. Each version names the kernel it is built for; see
[docs/decisions/0010](docs/decisions/0010-module-versions-count-on-their-own.md) and
[docs/developer/build-and-test.md](docs/developer/build-and-test.md#kernel-version).

## 0.3.1

Built for kernel 0.12 (checked against the kernel's `main` branch until `v0.12.0` is tagged).

- Same types, profiles, hooks and page as `0.3.0`, rebuilt and checked against kernel 0.12. The
  module code still uses the module world `i3cm:module@0.6.6`, which kernel 0.12 keeps for
  modules built against it.
- The package is signed by the CI on the tag. An instance whose kernel has the organization's key
  built in installs it without further settings; otherwise install it with its signature file and
  the organization's key configured as trusted, or allow unsigned packages.
- Documentation for kernel 0.12: assigning the profiles under rights per room, who may run the
  source check, the two operator switches (development tenants, unsigned packages), switching an
  instance to development mode later.
- Tests: the version in `ops/Cargo.toml` matches this file; `ops/wit/module.wit` matches the
  kernel's copy of the world; no internal names in the repository.

Known limits:

- `i3cm studio load` creates new source files without naming their room. On kernel 0.12 this fails
  for a developer without the guardian role, and for a guardian each new file is also filed in the
  root room. It works as intended only with a kernel in which `i3cm studio load` names the room of
  new files.
- The content of a source file is sent inline and is limited to 1 MiB per file; the kernel refuses
  larger files with `content.inline_too_large`.
- The kernel's source check has no limit on the number of checks running at the same time.

## 0.3.0

Built for kernel `v0.11.1`.

- Module code (`ops/`, Rust, WebAssembly component against `i3cm:module@0.6.6`): the hooks
  `checkPath` (a source file's path stays inside `i3cm/`) and `checkUnique` (paths are unique
  within a module).
- CI packs the module on a tag. The package was not signed and not published.

## 0.2.0

Built for kernel `v0.8.3`.

- No package of the module: the work of this version, `i3cm studio register` (server and tenant
  per repository), went into the kernel's local tool.

## 0.1.0

Built for kernel `v0.7.0`.

- Declarative part of the studio: the types `studio:ModuleSource` and `studio:SourceFile`, the
  profiles `studio:viewer` and `studio:developer`, the room `studio`, the aspect `studio:sources`,
  translations and the page `studio` with the kernel's source workbench.
- Only for development tenants (`developmentOnly`).
- Developer documentation and structure tests.
