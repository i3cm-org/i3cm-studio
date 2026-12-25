# Decisions

Decisions that shape the studio, in the format of MADR (Markdown Architectural Decision Records).
Each record states its context, the decision, the alternatives considered and the consequences. A
record is never rewritten in substance: a later decision supersedes it and the old record points
to its successor. Decisions of the kernel are documented in the
[kernel's decision records](https://github.com/i3cm-org/i3cm-base/tree/main/docs/decisions).

New records start from [the template](0000-template.md). The date of a record is the date the
decision was written down. A record with the status `proposed` names its open questions.

| Record | Decision | Status |
|---|---|---|
| [0001](0001-sources-as-objects.md) | Module sources live in the tenant as objects, one per file | accepted |
| [0002](0002-copy-whole-states-never-merge.md) | Loading and saving copy whole states and never merge | accepted |
| [0003](0003-declarative-part-only.md) | The studio edits the declarative part; module code is written in an IDE | accepted |
| [0004](0004-development-tenants-only.md) | The studio runs only in development tenants | accepted |
| [0005](0005-path-rules-in-the-server.md) | The server enforces the path rules of source files | accepted |
| [0006](0006-connection-per-repository.md) | Server and tenant per repository, tokens per server and tenant outside it | accepted |
| [0007](0007-workbench-as-kernel-component.md) | The source workbench is a general component of the kernel | accepted (for `0.3.x`; not used from `0.4.0-pre.1` on; to be superseded by 0008 with the first studio bundled in a kernel image) |
| [0008](0008-studio-leaves-the-kernel-repository.md) | The studio leaves the kernel repository | accepted |
| [0009](0009-sources-checked-on-the-server.md) | Sources are checked on the server, in their unsaved state | accepted |
| [0010](0010-module-versions-count-on-their-own.md) | The module counts its versions on its own and names the kernel each one is built for | accepted |
| [0011](0011-sources-are-never-frozen.md) | Module sources are never frozen | accepted |
