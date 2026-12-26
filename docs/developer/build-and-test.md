# Build and test

## Checks

| Check | Command | What it covers |
|---|---|---|
| Repository structure | `node --test test/*.test.mjs` | `module.ts`, types, aspect, texts, icons and templates fit together; the workbench's names match the types and its texts exist in both languages; hooks name declared operations; `lib.rs` handles every declared operation; the version in `ops/Cargo.toml` is the newest in `CHANGELOG.md` and every version there names its kernel; no internal names in the repository's files |
| Against the kernel | the same tests with a kernel checkout (below) | the WIT copy equals the kernel's from the line `package` on; the kernel's `typecat` builds the module's catalog part with the page, color, icons, icon weights, `mandatory` exactly `"development"` and `minKernel`; the browser code compiles strictly and stays in the module's namespace; foreign tags and imports, an icon with a script and a page without its template are refused |
| Browser code | `node --experimental-strip-types --import ./test/ui/frame-hook.mjs --test test/ui/*.test.mjs` with `I3CM_FRAME_UI` | the workbench's helpers, with a table of valid and invalid module names; `<studio-workbench>` against the kernel's frame: paging, packages, saving, new modules and files and their room, refused writes, a busy or missing source check |
| Module rules | `cd ops && cargo test` | path rules, reading the kernel's JSON, quoting, error form |
| Formatting and lints | `cd ops && cargo fmt --all --check && cargo clippy --locked --all-targets -- -D warnings` | Rust style |
| Component build | `cd ops && cargo build --locked --release --target wasm32-wasip2` | the WebAssembly component |
| Types | the kernel's `typecat check` | the declarations and the browser code compile against the kernel's types and `@i3cm/ui` (with `--server none` the server's catalog checker is not run) |

The tests against the kernel read the kernel checkout in `.i3cm-kernel/` (where the CI puts it) or
in `$I3CM_KERNEL`, with the npm packages of its `tools/typecat` installed. Without a checkout they
are skipped; in the CI (`GITHUB_ACTIONS` set) they fail instead.

**Browser code.** The repository has no `package.json` and no DOM library of its own. The tests
use the kernel's frame as the one dependency: `I3CM_FRAME_UI` names its `ui/` directory; the hook
`test/ui/frame-hook.mjs` resolves `@i3cm/ui` to the frame's `lib/i3cm-ui.js`; the tests take the
frame's minimal DOM and fake API (`lib/testing.js`) and its `<base-code-editor>`, `<base-diagram>`
and `<base-issue-list>`; Node runs the `.ts` files with `--experimental-strip-types` (Node 22 or
later). Without `I3CM_FRAME_UI` the component tests skip themselves; in the CI one test fails
instead. `test/ui/bad/` holds test data the checks must refuse; it is never packed. All node tests
at once, as the CI runs them:

```sh
(cd $KERNEL/tools/typecat && npm ci)     # once
I3CM_KERNEL=$KERNEL I3CM_FRAME_UI=$KERNEL/ui node --experimental-strip-types \
  --import ./test/ui/frame-hook.mjs --test test/*.test.mjs test/ui/*.test.mjs
```

`typecat` comes from a kernel checkout (`$KERNEL`, the kernel version the module is built against):

```sh
node $KERNEL/tools/typecat/typecat.mjs check $KERNEL/types --module . --server none
```

## Continuous integration

`.github/workflows/ci.yml` calls the shared workflows of the i3cm organization:

- **Every push** runs the node tests with `I3CM_FRAME_UI` set to the kernel's `ui/` (as the lint
  command), `cargo fmt`, clippy, `cargo test`, the component build and `typecat` against the kernel
  named in `kernel-ref`, checked out in `.i3cm-kernel/`.
- **A tag `v<major>.<minor>.<patch>`** also packs the module, with the version taken from the tag
  (`v0.3.1` gives `0.3.1`). A release job on a GitHub-hosted runner signs the package with the
  organization's module signing key and publishes it with its signature file
  (`studio-<version>.tar.gz.sig`). From `0.3.1` on, every published package is signed.
- **A pre-release tag** `v<major>.<minor>.<patch>-pre.<n>` (for example `v0.5.0-pre.4`) is packed
  and signed the same way and published as a pre-release, which never becomes the latest release.
  Pre-releases let the next version be tried before it is released; they are not for production.
- Before tagging, set the same version in `ops/Cargo.toml` and `ops/Cargo.lock`
  (`version = "0.5.0-pre.4"` for `v0.5.0-pre.4`) and add the version with its kernel to
  `CHANGELOG.md`; otherwise the run stops. `cargo metadata` in `ops/` (without `--locked`) writes the
  new version into `Cargo.lock` without building. Only commits on the default branch are released.
- **Contents of the package:** `module.json` (the module's catalog part, with its icons),
  `module.wasm`, `i18n/*.ftl`, `ui/studio.html`, the translated browser code `ui/studio/studio.js`
  and `ui/studio/sources.js`, the icons under `ui/studio/icons/`, the sources under `src/` and
  `SHA256SUMS`.

## Package by hand

The package is built with the kernel's `pack.mjs`:

```sh
rustup target add wasm32-wasip2          # once
cd ops && cargo build --release --target wasm32-wasip2 && cd ..
node $KERNEL/tools/typecat/pack.mjs $KERNEL/types . \
     --wasm ops/target/wasm32-wasip2/release/i3cm_studio.wasm --version X.Y.Z --out dist
```

`X.Y.Z` is the package version, for example `0.5.0-pre.4`. Without a signing key the package is
unsigned, and a key of your own is not trusted unless the instance is told so. Kernel 0.12.6
installs such a package only on an instance with `I3CM_ALLOW_DEVELOPMENT` and
`I3CM_ALLOW_UNSIGNED_PACKAGES`, with a warning; other instances refuse it (see the kernel's operator
documentation). A package built by hand is for local tries: it may contain
local paths, which the CI build removes. Publish only what the CI builds.

## Kernel version

The module counts its versions on its own (SemVer); they do not follow the kernel's (see
[decision 0010](../decisions/0010-module-versions-count-on-their-own.md)). Each version is built
and tested against one kernel. The decision lists every place that names it ([CHANGELOG.md](../../CHANGELOG.md),
`kernel-ref` of the CI workflow, the header of `ops/wit/module.wit`, the table below and the
version notes in the other documents); raise them on purpose, together. A tagged state names a
kernel tag or commit in `kernel-ref`, never a branch.

| Module | Built for kernel |
|---|---|
| `0.1.0` | `v0.7.0` |
| `0.2.0` | `v0.8.3` (never released as a module package; the milestone was delivered inside the kernel's local tool) |
| `0.3.0` | 0.11 (the kernel's default branch at the time, around `v0.11.1`) |
| `0.3.1` | 0.12.0 (`kernel-ref: v0.12.0`) |
| `0.4.0-pre.1` to `0.4.0-pre.4` | 0.12.6 (`kernel-ref: v0.12.6`), pre-releases; smallest kernel 0.12.6 |
| `0.5.0-pre.1` | 0.13.0-alpha.1 (`kernel-ref: v0.13.0-alpha.1`), pre-release; smallest kernel 0.13.0 |
| `0.5.0-pre.2`, `0.5.0-pre.3` | 0.13.0-alpha.3 (`kernel-ref: v0.13.0-alpha.3`), pre-releases; smallest kernel 0.13.0-alpha.3 |
| `0.5.0-pre.4` | 0.13.0-beta.1 (`kernel-ref: v0.13.0-beta.1`), pre-release; smallest kernel 0.13.0-beta.1 |

**Smallest kernel version.** From `0.4.0-pre.1` on the package also names the oldest kernel it runs
on: `minKernel` in the `module` declaration of `i3cm/module.ts`, which `typecat` copies into the
catalog part of the package. A kernel older than that refuses to install it. Raise it together with
`kernel-ref` when the module starts to need something of a newer kernel, at the latest when a
version is tagged against a newer kernel; `0.5.0-pre.4` names 0.13.0-beta.1, the
pre-release it is built and tested against (kernels from 0.12.2 up to 0.13.0-alpha.1 take no pre-release
part in `minKernel` and refuse the package with `module.bad_part`). A test checks that the catalog carries it.

The module code uses the module world `i3cm:module@0.6.6`. Kernel 0.13.0-beta.1 keeps this world for
modules built against it, in `wit/compat/module-0.6.6.wit`; `ops/wit/module.wit` is a copy of that
file, and a test compares the two.
