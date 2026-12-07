# Build and test

## Checks

| Check | Command | What it covers |
|---|---|---|
| Repository structure | `node --test test/*.test.mjs` | `module.ts`, types, aspect, texts and templates fit together; hooks name declared operations; `lib.rs` handles every declared operation; the version in `ops/Cargo.toml` is the newest in `CHANGELOG.md` and every version there names its kernel; the WIT copy equals the kernel's from the line `package` on; no internal names in the repository's files |
| Module rules | `cd ops && cargo test` | path rules, reading the kernel's JSON, quoting, error form |
| Formatting and lints | `cd ops && cargo fmt --all --check && cargo clippy --locked --all-targets -- -D warnings` | Rust style |
| Component build | `cd ops && cargo build --locked --release --target wasm32-wasip2` | the WebAssembly component |
| Types | the kernel's `typecat check` | the declarations compile against the kernel's types (with `--server none` the server's catalog checker is not run) |

The WIT comparison reads the kernel checkout in `.i3cm-kernel/` (where the CI puts it) or in
`$I3CM_KERNEL`. Without a checkout it is skipped; in the CI (`GITHUB_ACTIONS` set) it fails
instead:

```sh
I3CM_KERNEL=$KERNEL node --test test/*.test.mjs
```

`typecat` comes from a kernel checkout (`$KERNEL`, the kernel version the module is built against):

```sh
(cd $KERNEL/tools/typecat && npm ci)     # once
node $KERNEL/tools/typecat/typecat.mjs check $KERNEL/types --module . --server none
```

## Continuous integration

`.github/workflows/ci.yml` calls the shared workflows of the i3cm organization:

- **Every push** runs the node tests (as the lint command), `cargo fmt`, clippy, `cargo test`, the
  component build and `typecat` against the kernel named in `kernel-ref`, checked out in
  `.i3cm-kernel/`.
- **A tag `v<major>.<minor>.<patch>`** also packs the module, with the version taken from the tag
  (`v0.3.1` gives `0.3.1`). A release job on a GitHub-hosted runner signs the package with the
  organization's module signing key and publishes it with its signature file
  (`studio-<version>.tar.gz.sig`). From `0.3.1` on, every published package is signed.
- Before tagging, set the same version in `ops/Cargo.toml` and `ops/Cargo.lock`
  (`version = "0.3.1"` for `v0.3.1`) and add the version with its kernel to `CHANGELOG.md`;
  otherwise the run stops. Only commits on the default branch are released.

## Package by hand

The package is built with the kernel's `pack.mjs`:

```sh
rustup target add wasm32-wasip2          # once
cd ops && cargo build --release --target wasm32-wasip2 && cd ..
node $KERNEL/tools/typecat/pack.mjs $KERNEL/types . \
     --wasm ops/target/wasm32-wasip2/release/i3cm_studio.wasm --version X.Y.Z --out dist
```

`X.Y.Z` is the package version, for example `0.3.1`. Without a signing key the package is
unsigned, and a key of your own is not trusted unless the instance is told so. Kernel 0.12.0
installs such a package only on a development instance (`I3CM_ALLOW_DEVELOPMENT`), with a
warning; other instances refuse it (see the kernel's operator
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
| `0.3.1` | 0.12.0 (until that tag exists, the CI checks the module world and `typecat` against the kernel's `main` branch) |

The module code uses the module world `i3cm:module@0.6.6`. Kernel 0.12.0 keeps this world for
modules built against it, in `wit/compat/module-0.6.6.wit`; `ops/wit/module.wit` is a copy of that
file, and a test compares the two.
