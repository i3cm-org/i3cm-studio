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
| Give people access to the studio in a tenant | [tenant-admin/README.md](tenant-admin/README.md) |

The general building blocks and the command line tool the studio works with belong to the i3cm
kernel and are documented there:

- [Tools: `i3cm studio` and `i3cm scaffold`](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/tools.md)
- [UI: module code in the browser, the components for tool pages and the helpers of `@i3cm/ui`](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/ui.md)
- [API: `POST /v1/catalog/check`](https://github.com/i3cm-org/i3cm-base/blob/main/docs/developer/api.md)
- [Writing modules: types, modules, UI](https://github.com/i3cm-org/i3cm-base/tree/main/docs/developer)

## Status

This documentation describes the studio package `0.5.0-pre.1`, a pre-release built for kernel
0.13.0-alpha.1 (and refused by kernels before 0.13), with the local tool `i3cm studio` of that
kernel. It is not for production. The last release is `0.3.1`, built for kernel 0.12.0; the last
pre-release for kernel 0.12 is `0.4.0-pre.4`. Where `0.3.1` behaves differently, the documents say so. [CHANGELOG.md](../CHANGELOG.md) lists every version with its
kernel and the known limits. What comes with `0.4.0` and later is marked **planned**.
