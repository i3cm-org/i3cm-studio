# Operating the studio

The studio needs no service of its own. It is a module package that runs inside the kernel; the
operator's part is to allow development tenants and to install the package.

## Allow development tenants

The studio declares `developmentOnly: true`: it can only be activated in a development tenant. The
operator allows development tenants per instance and creates them:

```sh
I3CM_ALLOW_DEVELOPMENT=true i3cm-server init-tenant acme-dev --development
```

`I3CM_ALLOW_DEVELOPMENT` must be set for the server too. An instance started with the start tool
([i3cm-start](https://github.com/i3cm-org/i3cm-start)) as `up single --development` is a
development instance with a development tenant (`dev` by default); the start tool sets the switch
itself, do not set it by hand there, and the mode is fixed at the first start. On such an instance the kernel also
installs module packages without a trusted signature, with a warning, so that a module under
development need not be signed for every build. The flag is a convenience, not a security
boundary: run development tenants on an instance of their own, never next to business data. A
tenant is a development tenant from its creation on (`--development`). The kernel's
[operator documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/tenants-and-modules.md)
describes development tenants and installing modules in full.

## Install the package

The CI builds the package `studio-<version>.tar.gz` on every version tag, signs it with the
organization's module signing key (`studio-<version>.tar.gz.sig`) and publishes both as a release
of this repository. `0.3.1` is the first signed and published package; `0.3.0` was built unsigned
and has no published package. Download both files of the release and install them on the host of
the main container, with the same modules directory as the server:

```sh
i3cm-server module install studio-0.3.1.tar.gz            # signature read from the .sig file
```

Kernel 0.12.0 does not carry the organization's public key yet, and the key is not published
yet. The normal way for `0.3.1` is therefore a development instance, which installs the package
without a trusted signature, with a warning; other instances refuse it. Once the key is published,
it can be given to the kernel as a trusted key (`I3CM_TRUSTED_KEYS`, or `I3CM_TRUSTED_KEYS_FILE`
with one key per line; see the kernel's
[configuration](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/configuration.md)).
Set it for the server of the main containers permanently, not only for the install command: the
server checks the signatures of installed modules again at every start.

On an instance of the start tool, do not use the command above; follow the start tool's
documentation for installing a package you have (on a development instance it names the command
`dev-install`).

Once a release is listed in the module registry, `i3cm-server module install studio@<version>
--registry <url>` installs it with checksum and signature from there.

**Upgrading from 0.3.0:** install `0.3.1` over it. Types, profiles, hooks and the room are
unchanged; there is nothing to migrate, and existing modules, files and assignments stay as they
are.

The module is in force after the next start of the main containers. Then a tenant administrator
of a development tenant can activate it (see [../tenant-admin/README.md](../tenant-admin/README.md)).

The package needs the module `base` and a kernel that supports the module interface
`i3cm:module@0.6.6`. `0.3.1` is built for kernel 0.12.0; `0.3.0` was built for the 0.11 kernel
([CHANGELOG.md](../../CHANGELOG.md) lists the kernel of every version). The package manifest does
not name a kernel version, so the kernel does not check this; install the version that fits.

## Source check

The workbench checks unsaved sources with the kernel's `POST /v1/catalog/check`. The server builds
them with `node` and `typecat`; the kernel image sets everything it needs. Outside the image set
`I3CM_NODE`, `I3CM_TYPECAT` and `I3CM_TYPES_DIR` (see the kernel's
[configuration](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/configuration.md)).
The check builds declarations sent by the caller on the server. From kernel 0.12.0 on it is
open in development tenants to any signed-in account (on older kernels only to guardians and
whoever may write `studio:SourceFile`), and refused in other tenants. Kernel 0.12.0 does not
yet limit how many checks run at the same time; each check is bounded in size and time, so the
risk is load on a development instance from a signed-in account, not access to data.

## What it stores

Everything the studio writes is ordinary tenant data in the room `studio`: one
`studio:ModuleSource` per module under development and one `studio:SourceFile` per file, with
versions like every other object. Backup and restore of the tenant cover it; there is nothing to
back up separately.

## Planned

- With the module version `0.4.0`, for a kernel version after 0.12.0, the studio is planned to ship
  inside the kernel image as a package of its own instead of being installed separately. It is
  then active by itself in every development tenant and never in other tenants; an instance
  without development tenants has the package but no active studio
  ([decision 0008](../decisions/0008-studio-leaves-the-kernel-repository.md)).
- With `0.4.0`, module sources are planned to be never frozen
  ([decision 0011](../decisions/0011-sources-are-never-frozen.md)). A source frozen under `0.3.x`
  stays frozen; save the module to its repository first, then remove it with `purge-object` and
  load it again.
- Before that, the kernel is planned to limit how many source checks run at the same time.
- Not in kernel 0.12.0, planned for a later 0.12 release:
  - a separate switch for unsigned packages (`I3CM_ALLOW_UNSIGNED_PACKAGES`), so that allowing
    development tenants no longer allows unsigned packages by itself;
  - switching an existing instance to development mode later, with no way back;
  - the organization's public key built into the kernel, so that signed packages install without
    configuring a trusted key.

  This page is updated when the kernel provides them.
- The local tool `i3cm studio` stays part of the kernel's program.
