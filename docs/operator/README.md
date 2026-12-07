# Operating the studio

The studio needs no service of its own. It is a module package that runs inside the kernel; the
operator's part is to allow development tenants and to install the package.

## Allow development tenants

The studio declares `developmentOnly: true`: it can only be activated in a development tenant. The
operator allows development tenants per instance and creates them:

```sh
I3CM_ALLOW_DEVELOPMENT=true i3cm-server init-tenant acme-dev --development
```

`I3CM_ALLOW_DEVELOPMENT` must be set for the server too. The flag is a convenience, not a security
boundary: run development tenants on an instance of their own, never next to business data.

Kernel 0.12 has two switches where kernel 0.11 had one:

| Switch | Allows |
|---|---|
| `I3CM_ALLOW_DEVELOPMENT=true` | development tenants (and with them the studio) |
| `I3CM_ALLOW_UNSIGNED_PACKAGES=true` | installing module packages without a trusted signature |

On kernel 0.11 the first switch also allowed unsigned packages. The studio package `0.3.1` is
signed and needs only the first switch; developers who install packages of their own modules
built by hand need the second as well.

An instance that runs without development mode can be switched to it later, with no way back: by
a person at the machine or by the operator's administrator through the API. The kernel's
[operator documentation](https://github.com/i3cm-org/i3cm-base/tree/main/docs/operator) describes
the switches, the later switch to development mode, development tenants and installing modules in
full.

## Install the package

The CI builds the package `studio-<version>.tar.gz` on every version tag, signs it with the
organization's module signing key (`studio-<version>.tar.gz.sig`) and publishes both as a release
of this repository. `0.3.1` is the first signed and published package; `0.3.0` was built unsigned
and has no published package. Download both files of the release and install them on the host of
the main container, with the same modules directory as the server:

```sh
i3cm-server module install studio-0.3.1.tar.gz            # signature read from the .sig file
```

A kernel that has the organization's key built in accepts the signed package without further
settings. On a kernel without it, configure the organization's key as trusted (see the kernel's
operator documentation) or allow unsigned packages with `I3CM_ALLOW_UNSIGNED_PACKAGES`.

Once a release is listed in the module registry, `i3cm-server module install studio@<version>
--registry <url>` installs it with checksum and signature from there.

The module is in force after the next start of the main containers. Then a tenant administrator
of a development tenant can activate it (see [../tenant-admin/README.md](../tenant-admin/README.md)).

The package needs the module `base` and a kernel that supports the module interface
`i3cm:module@0.6.6`. `0.3.1` is built for kernel 0.12; `0.3.0` was built for kernel `v0.11.1`
([CHANGELOG.md](../../CHANGELOG.md) lists the kernel of every version). The package manifest does
not name a kernel version, so the kernel does not check this; install the version that fits.

## Source check

The workbench checks unsaved sources with the kernel's `POST /v1/catalog/check`. The server builds
them with `node` and `typecat`; the kernel image sets everything it needs. Outside the image set
`I3CM_NODE`, `I3CM_TYPECAT` and `I3CM_TYPES_DIR` (see the kernel's
[configuration](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/configuration.md)).
The check builds declarations sent by the caller on the server. On kernel 0.12 it is open in
development tenants to any signed-in account, and refused in other tenants. Kernel 0.12 does not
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
- Before that, the kernel is planned to limit how many source checks run at the same time.
- The local tool `i3cm studio` stays part of the kernel's program.
