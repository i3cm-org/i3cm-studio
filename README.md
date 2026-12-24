# i3cm-studio

Due to limitations in my Claude plan, work on the next milestone is paused: this repo contains the current implementation plus the spec and decisions for the next milestone; its implementation will be delivered soon.

**i3cm brings agentic work to systems of record.** AI agents are fast, flexible and productive. Business software has to be traceable, true to its data and reliable. i3cm joins the two. Every change is a transaction and creates a new version, nothing is overwritten, and every state can be traced and restored. That makes it safe to let agents work directly on the data a business depends on. The same base scales from one person's knowledge store to replacing an ERP.

**Agents work the way they already do.** Today's agents are at home with Unix tools and file systems: `ls`, `cat`, `grep`, `find`, editors and pipes. i3cm meets them there instead of inventing a protocol of their own. The data appears as a file system, and Unix tools read and write it, with the same rights and the same versioning as the API. Agents need no adapter and no training on a new interface, so they work at full speed; our current tests confirm this.

**From notes to an application — if you want one.** Agents like to work in plain Markdown files: notes, decisions, task lists. In i3cm such a working folder is data from the first line — every file is an object with a type and a history — and it can stay that way: flexible, changed by agents and people as the work requires. When a way of working has proven itself, it can be turned into an application with rights, checks and a user interface, while the files remain the same objects. An existing wiki is brought in with one tool, and a mere pile of documents is first turned into such a wiki the way agents already do well.

**Quickstart.** One command starts i3cm on your machine: `podman run --rm -it -v $XDG_RUNTIME_DIR/podman/podman.sock:/run/podman.sock ghcr.io/i3cm-org/i3cm-start:<version> up single`. Details, Docker, macOS and Windows, and the start prompts for agents are in [i3cm-start](https://github.com/i3cm-org/i3cm-start) ([start prompts](https://github.com/i3cm-org/i3cm-start/tree/main/prompts)).

**Under heavy development.** i3cm is young and moves fast. Interfaces, data formats and module contracts are not stable yet, and by design they will change until 1.0. Pin exact versions and expect breaking changes.

**Built with agentic software engineering.** Agents write most of the code, tests and documentation. People set the direction, make the decisions and are responsible for the result. Agents built on other models than the one that wrote a change review it, and every design decision is recorded.

**Free as a base, open for business.** We believe that base software like this should be free: it opens up many possibilities and leaves users in control of their own systems. That is why i3cm is open source under Apache-2.0. We invite everyone to contribute general-purpose modules as open source too, and we also want specialised software on top of i3cm to be offered under commercial licenses. Apache-2.0 allows both, and its explicit patent grant protects everyone who uses or contributes to i3cm.

**Contributions welcome.** Ideas, questions, bug reports and code are all welcome. Topics where help is especially wanted are collected in the [Discussions](https://github.com/i3cm-org/i3cm-base/discussions). The [documentation](https://github.com/i3cm-org/i3cm-base/tree/main/docs) explains the concepts.

**This repository** is the `studio` module of [i3cm](https://github.com/i3cm-org/i3cm-base). Modules bring the business functions, such as tasks, documents and mail. The kernel provides objects, versions, rights and the interfaces for people and agents.

## Overview

Development studio module for [i3cm](https://github.com/i3cm-org/i3cm-base)
(namespace `studio:`). It is a tool module for development tenants: from `0.4.0-pre.1` on it is
active by itself in every development tenant and in no other tenant.

The studio edits the declarative part of an i3cm module (types, aspects, views, profiles, rooms,
texts) in the browser, checks it with the server on every change, and shows the types as a
simplified UML diagram. Module code (operations, hooks) is written in a classic IDE; the local
`i3cm` program loads a module repository into a development tenant, saves it back and creates
scaffolds for the IDE.

This repository holds the module itself: types, profiles, room, aspect, icons, translations, the
UI templates, the workbench as browser code (`i3cm/ui/studio.ts` and `i3cm/ui/sources.ts`, the
component `<studio-workbench>` on the page `main`) and, in `ops/`, the module code (Rust,
WebAssembly): two hooks that keep the path of a source file inside `i3cm/` and unique within its
module. The general building blocks (editor, diagram, issue list), the source check and the
`i3cm studio` / `i3cm scaffold` commands belong to the i3cm kernel.

Version: `0.5.0-pre.1`, a pre-release built for kernel 0.13.0-alpha.1 and refused by kernels before
0.13; not for production. The last release is `0.3.1`, built for kernel 0.12.0. The module counts its
versions on its own; [CHANGELOG.md](CHANGELOG.md) names the kernel each version is built for and
its known limits.

- Documentation: [docs/README.md](docs/README.md) (architecture, working with the studio, types,
  operations and hooks, build and test, operating, tenant setup, decisions)
- Layout: `i3cm/` (declarations, texts, templates, icons, browser code), `ops/` (module code),
  `test/` (structure of the repository, catalog part), `test/ui/` (browser code against the
  kernel's frame)
- Checks without a server: the node tests (`test/*.test.mjs`, `test/ui/*.test.mjs`, the browser
  code with `I3CM_FRAME_UI` set to the kernel's `ui/`), `cd ops && cargo test` (rules of the
  module code) and the kernel's `typecat check`
  ([docs/developer/build-and-test.md](docs/developer/build-and-test.md))
- CI: every push runs these checks, clippy and the component build (`.github/workflows/ci.yml`);
  a tag `v*` also packs, signs and publishes the module, with the version taken from the tag (a
  tag with a pre-release part, such as `v0.4.0-pre.1`, as a pre-release)

## License

Apache License 2.0, see [LICENSE](LICENSE).
