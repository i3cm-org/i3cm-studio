# Documentation

The studio is a tool module of [i3cm](https://github.com/i3cm-org/i3cm-base) for people who write
modules. In a development tenant it edits the declarative part of a module (types, aspects, views,
profiles, rooms, texts) in the browser, checks it with the server on every change and shows the
types as a simplified class diagram. Module code is written in a classic IDE.

Where to start, by what you want to do:

| You want to | Read |
|---|---|
| Understand how the parts fit together | [architecture.md](architecture.md), then [decisions/](decisions/README.md) for why |
| Work on a module with the studio | [developer/studio.md](developer/studio.md) |
| Know the studio's types and aspect | [developer/types.md](developer/types.md) |
| Know the rules the server enforces on source files | [developer/operations-and-hooks.md](developer/operations-and-hooks.md) |
| Test, build and release this module | [developer/build-and-test.md](developer/build-and-test.md) |
| Offer development tenants on an instance | [operator/README.md](operator/README.md) |
| Activate the studio in a tenant and give people access | [tenant-admin/README.md](tenant-admin/README.md) |

The browser components and the command line tool the studio works with belong to the i3cm kernel
and are documented there:

- [Tools: `i3cm studio` and `i3cm scaffold`](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/tools.md)
- [UI: `<base-source-workbench>` and the components for tool pages](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/ui.md)
- [API: `POST /v1/catalog/check`](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/api.md)
- [Writing modules: types, modules, UI](https://github.com/i3cm-org/i3cm-base/tree/main/docs/developer)

## Status

This documentation describes the studio package `0.3.1`, built for kernel 0.12 (checked against
the kernel's `main` branch until `v0.12.0` is tagged), with the local tool `i3cm studio` of that
kernel. The package `0.3.0` was built for kernel `v0.11.1`; [CHANGELOG.md](../CHANGELOG.md) lists
every version with its kernel and the known limits. Changes for the next module version (`0.4.0`)
are marked **planned**.
