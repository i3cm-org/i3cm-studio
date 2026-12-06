# Build and test

## Checks

| Check | Command | What it covers |
|---|---|---|
| Repository structure | `node --test test/*.test.mjs` | `module.ts`, types, aspect, texts and templates fit together; hooks name declared operations; `lib.rs` handles every declared operation; the WIT copy has the expected package |
| Module rules | `cd ops && cargo test` | path rules, reading the kernel's JSON, quoting, error form |
| Formatting and lints | `cd ops && cargo fmt --all --check && cargo clippy --locked --all-targets -- -D warnings` | Rust style |
| Component build | `cd ops && cargo build --locked --release --target wasm32-wasip2` | the WebAssembly component |
| Types | the kernel's `typecat check` | the declarations compile against the kernel's types (with `--server none` the server's catalog checker is not run) |

`typecat` comes from a kernel checkout (`$KERNEL`, the kernel tag the module is built against):

```sh
(cd $KERNEL/tools/typecat && npm ci)     # once
node $KERNEL/tools/typecat/typecat.mjs check $KERNEL/types --module . --server none
```

## Continuous integration

`.github/workflows/ci.yml` calls the shared workflows of the i3cm organization:

- **Every push** runs the node tests (as the lint command), `cargo fmt`, clippy, `cargo test`, the
  component build and `typecat` against the kernel tag named in `kernel-ref`.
- **A tag `v<major>.<minor>.<patch>`** also packs the module, with the version taken from the tag
  (`v0.3.0` gives `0.3.0`). A release job on a GitHub-hosted runner signs the package with the
  organization's module signing key and publishes it.
- Before tagging, set the same version in `ops/Cargo.toml` (`version = "0.3.0"` for `v0.3.0`);
  otherwise the run stops. Only commits on the default branch are released.

## Package by hand

The package is built with the kernel's `pack.mjs`:

```sh
rustup target add wasm32-wasip2          # once
cd ops && cargo build --release --target wasm32-wasip2 && cd ..
node $KERNEL/tools/typecat/pack.mjs $KERNEL/types . \
     --wasm ops/target/wasm32-wasip2/release/i3cm_studio.wasm --version X.Y.Z --out dist
```

`X.Y.Z` is the package version, for example `0.3.0`. Without a signing key the package is
unsigned; a development instance of kernel 0.11 installs it with a warning, a production instance refuses it (see
the kernel's operator documentation). A package built by hand is for local tries: it may contain
local paths, which the CI build removes. Publish only what the CI builds.

## Kernel version

The module is built and tested against one kernel tag, named in `kernel-ref` of the CI workflow and
in the header of `ops/wit/module.wit`. Raise both on purpose, together.
