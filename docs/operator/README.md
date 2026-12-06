# Operating the studio

The studio needs no service of its own. It is a module package that runs inside the kernel; the
operator's part is to allow development tenants and to install the package.

## Allow development tenants

The studio declares `developmentOnly: true`: it can only be activated in a development tenant. The
operator allows development tenants per instance and creates them:

```sh
I3CM_ALLOW_DEVELOPMENT=true i3cm-server init-tenant acme-dev --development
```

`I3CM_ALLOW_DEVELOPMENT` must be set for the server too. On such an instance the kernel 0.11 also
installs module packages without a trusted signature, with a warning, so that a module under
development need not be signed for every build. The flag is a convenience, not a security
boundary: run development tenants on an instance of their own, never next to business data. The
kernel's [operator documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/tenants-and-modules.md)
describes development tenants and installing modules in full.

## Install the package

The CI builds the package `studio-<version>.tar.gz` on every version tag. From the next release
on it also signs it (`studio-<version>.tar.gz.sig`) and publishes both; `0.3.0` was built unsigned
and has no published package, so build it from the tag (see
[../developer/build-and-test.md](../developer/build-and-test.md)) and install it on a development
instance. Install on the host of the main container, with the same modules directory as the
server:

```sh
i3cm-server module install studio-0.3.0.tar.gz            # signature read from the .sig file, if any
```

Once a release is listed in the module registry, `i3cm-server module install studio@<version>
--registry <url>` installs it with checksum and signature from there.

The module is in force after the next start of the main containers. Then a tenant administrator
of a development tenant can activate it (see [../tenant-admin/README.md](../tenant-admin/README.md)).

The package needs the module `base` and a kernel that supports the module interface
`i3cm:module@0.6.6` (kernel `v0.11.1` or later in the 0.11 line).

## Source check

The workbench checks unsaved sources with the kernel's `POST /v1/catalog/check`. The server builds
them with `node` and `typecat`; the kernel image sets everything it needs. Outside the image set
`I3CM_NODE`, `I3CM_TYPECAT` and `I3CM_TYPES_DIR` (see the kernel's
[configuration](https://github.com/i3cm-org/i3cm-base/blob/main/docs/operator/configuration.md)).
The check builds declarations sent by the caller on the server; it is open only in development
tenants, to guardians and to whoever may write `studio:SourceFile`.

## What it stores

Everything the studio writes is ordinary tenant data in the room `studio`: one
`studio:ModuleSource` per module under development and one `studio:SourceFile` per file, with
versions like every other object. Backup and restore of the tenant cover it; there is nothing to
back up separately.

## Planned

- With the next kernel version (0.12) the studio is planned to ship inside the kernel image as a
  package of its own instead of being installed separately. Shipping with the image does not make
  it mandatory; see the open questions below.
- With that version, installing unsigned packages is planned to need a second explicit setting in
  addition to allowing development tenants.

**Open questions.** These are not decided; this page is updated when they are.

1. Whether the studio is active in every tenant, only in development tenants, or activated by hand
   once it ships with the kernel image.
2. Whether the local tool `i3cm studio` stays part of the kernel's program or ships with the module.
3. Who may call the source check.
