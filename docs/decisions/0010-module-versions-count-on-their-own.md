# 0010 — The module counts its versions on its own and names the kernel each one is built for

- Status: accepted
- Date: 2026-12-07 (updated 2026-12-16)

## Context

The studio is released independently of the kernel. A module version is built and tested against
one kernel version, and an operator has to know which kernel a package fits. The package manifest
names the modules a package requires, but no kernel version. Tying the module's numbers to the
kernel's would force a module release for every kernel release, and a fix of the module alone
would have no number of its own.

## Decision

1. The module has its own version numbers (SemVer, before 1.0 with the usual freedom for breaking
   changes). They do not follow the kernel's: `0.3.0` is built for kernel 0.11, `0.3.1` for
   kernel 0.12.0.
2. Each version names the kernel it is built for. These places are raised together:
   - `CHANGELOG.md`: one line "Built for kernel …" per version;
   - `kernel-ref` in `.github/workflows/ci.yml`;
   - the header comment of `ops/wit/module.wit`;
   - the table in [build-and-test.md](../developer/build-and-test.md#kernel-version);
   - the version and kernel named in `README.md`, `docs/README.md`, `docs/developer/studio.md`
     and `docs/operator/README.md`.
3. A tagged state names a kernel tag or commit in `kernel-ref`, never a branch, so that its run can
   be repeated.
4. The version in `ops/Cargo.toml` is the newest version in `CHANGELOG.md`; a test checks it.

## Alternatives considered

- **Module versions equal to kernel versions:** a module release for every kernel release, and no
  number for a fix of the module alone.
- **The kernel version in the package manifest:** the manifest has no field for it yet; the module
  adds one once the kernel defines it.

## Consequences

- Operators read the kernel of a package in `CHANGELOG.md` and in the documentation, not in its
  version number.
- Raising the kernel is a change of its own, in all places of point 2. A test holds only the
  version against `CHANGELOG.md`; the other places are kept in step by hand.
- Until the manifest names a kernel version, nothing stops installing a package on an unsuitable
  kernel; the documentation has to say which kernel fits.
- From kernel 0.12.2 on the manifest can name the smallest kernel (`minKernel`), and older kernels
  refuse the package. The module names it from `0.4.0-pre.1` on (0.12.6; `0.5.0-pre.1` 0.13.0, `0.5.0-pre.2`
  0.13.0-alpha.3, `0.5.0-pre.4` 0.13.0-beta.1); it is one more place to
  raise with the kernel, kept in step by hand, and a test checks that the catalog carries it.
