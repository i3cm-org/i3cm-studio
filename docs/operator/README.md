# Operating the studio

The studio needs no service of its own. It is a module package that runs inside the kernel; the
operator's part is to allow development tenants and to install the package.

## Allow development tenants

The studio declares `mandatory: "development"` and `developmentOnly: true`: once its package is
installed, the kernel activates it by itself in every development tenant and never in other
tenants, where activating it is refused. The operator allows development tenants per instance and
creates them:

```sh
I3CM_ALLOW_DEVELOPMENT=true i3cm-server init-tenant acme-dev --development
```

`I3CM_ALLOW_DEVELOPMENT` must be set for the server too. From kernel 0.12.4 on it allows
development tenants only; installing module packages without a trusted signature (packages you
build by hand for your own modules) needs `I3CM_ALLOW_UNSIGNED_PACKAGES=true` as well, with a
warning. The studio's package is signed by the organization, whose key the kernel carries from
0.12.4 on, so it needs no second switch. An existing tenant can be switched to a development
tenant later, for good, with `i3cm-server set-development <tenant> --confirm <tenant>` (or
`PUT /v1/operator/tenants/{id}/development`); the switch activates the studio there at once.

An instance started with the start tool ([i3cm-start](https://github.com/i3cm-org/i3cm-start)) as
`up single --development` is a development instance with a development tenant (`dev` by default);
the start tool sets the switches itself, do not set them by hand there. The switches are a
convenience, not a security boundary: run development tenants on an instance of their own, never
next to business data. The kernel's
[operator documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/tenants-and-modules.md)
describes development tenants and installing modules in full.

## Install the package

The CI builds the package `studio-<version>.tar.gz` on every version tag, signs it with the
organization's module signing key (`studio-<version>.tar.gz.sig`) and publishes both as a release
of this repository; a tag with a pre-release part, such as `v0.4.0-pre.1`, as a pre-release.
`0.3.1` is the first signed and published package; `0.3.0` was built unsigned and has no published
package. Kernel 0.13.0-beta.1 does not bundle the studio yet: download both files of the release and
install them on the host of the main container, with the same modules directory as the server:

```sh
i3cm-server module install studio-0.5.0-pre.4.tar.gz      # signature read from the .sig file
```

The kernel (from 0.12.4 on) trusts the organization's key out of the box. The module is in force after the next
start of the main containers; the module sync then activates it in every development tenant.

On an instance of the start tool, do not use the command above; follow the start tool's
documentation for installing a package you have (on a development instance it names the command
`dev-install`).

Once a release is listed in the module registry, `i3cm-server module install studio@<version>
--registry <url>` installs it with checksum and signature from there.

**Kernel version.** `0.5.0-pre.4` is built for kernel 0.13.0-beta.1 and names it as its smallest
kernel (`minKernel`). For kernels 0.13.0-alpha.3 and 0.13.0-alpha.4 there is `0.5.0-pre.3`. For kernel 0.13.0-alpha.1 there is `0.5.0-pre.1`. For kernel 0.12.6 and later
0.12 versions there is `0.4.0-pre.4`. **Do not install a studio package on a kernel older than it
names.** Kernels from 0.12.2 on refuse it (`module.kernel_too_old`; those up to 0.13.0-alpha.1 refuse
`0.5.0-pre.4` with `module.bad_part`, because they cannot read a pre-release as the smallest kernel) and leave it out at start if its
files are there anyway; kernels before 0.12.2 refuse it as well, because they read `mandatory` only
as true or false, and do not start with its files in the modules directory. Before going back to an
older kernel within 0.12, remove the studio from the modules directory. `0.3.1` is built for kernel
0.12.0 and names no smallest kernel ([CHANGELOG.md](../../CHANGELOG.md) lists the kernel of every version).

**`0.5.0-pre.4` is a pre-release, not for production.** It is published to try the studio on
kernel 0.13.

**Upgrading from `0.3.1`:** first the kernel to 0.12.6, then install `0.4.0-pre.4` over the
studio. Attributes, profiles, hooks and the room are unchanged, and both types can no longer be
frozen; existing modules, files and assignments stay as they are. After the next start the studio is active in every development
tenant, also where it was never activated. **Upgrading from `0.3.0`** to `0.3.1` on kernel 0.12.0:
install over it; there is nothing to migrate.

**Upgrading from `0.4.0-pre.4` to `0.5.0-pre.1`:** take a backup first, database and modules
volume together. Kernel 0.13.0-alpha.1 is a pre-release with no way back to 0.12 once it has started
on a database: going back means restoring that backup. Read its upgrade notes.
Then upgrade the kernel to 0.13.0-alpha.1 and install the package over the old one. There is nothing
to migrate. The same way leads directly to kernel 0.13.0-beta.1 with `0.5.0-pre.4`. The direct way
from an older studio version was not tried.

**Upgrading from `0.5.0-pre.1`, `0.5.0-pre.2` or `0.5.0-pre.3` to `0.5.0-pre.4`:** first the kernel to
0.13.0-beta.1, then install the package over the old one. There is nothing to migrate.

From `0.5.0-pre.1` on the studio has an account of its own, `studio:system`. The module sync after
the next start creates it in every tenant where the studio is active, with the profile
`studio:checker`: it reads sources from the root room down and writes nothing (what it cannot see is
listed under [Operations and hooks](../developer/operations-and-hooks.md)). The kernel lists this
right at the root room among the rights a module brings.

## Source check

The workbench checks unsaved sources with the kernel's `POST /v1/catalog/check`. The server builds
them with `node` and `typecat`; the kernel image sets everything it needs. Outside the image set
`I3CM_NODE`, `I3CM_TYPECAT` and `I3CM_TYPES_DIR` (see the kernel's
[configuration](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/configuration.md)).
The check builds declarations sent by the caller on the server. It is open in development tenants
to any signed-in account (from kernel 0.12.0 on; on older kernels only to guardians and whoever may
write `studio:SourceFile`), and refused in other tenants. Each check is bounded in size and time,
and from kernel 0.12.2 on at most 2 checks run at the same time per tenant and 4 per instance; one
more is answered with `429 check.busy`, which the workbench shows and tries again. Kernel 0.12.0
had no such limit.

## What it stores

Everything the studio writes is ordinary tenant data in the room `studio`: one
`studio:ModuleSource` per module under development and one `studio:SourceFile` per file, with
versions like every other object. Backup and restore of the tenant cover it; there is nothing to
back up separately.

## Planned

- With a later release, the studio is planned to ship inside the kernel image of a later kernel version as
  a package of its own, instead of being installed separately; a bundled package then replaces a
  lower version installed by hand. An instance without development tenants has the package but no
  active studio ([decision 0008](../decisions/0008-studio-leaves-the-kernel-repository.md)).
- A source frozen under `0.3.x` stays frozen
  ([decision 0011](../decisions/0011-sources-are-never-frozen.md)); save the module to its
  repository first, then remove it with `purge-object` and load it again.
- The local tool `i3cm studio` stays part of the kernel's program.
