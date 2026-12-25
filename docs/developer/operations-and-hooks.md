# Operations and hooks

`ops/` holds the module's code, a WebAssembly component written in Rust against the kernel's
module interface (`ops/wit/module.wit`, a copy of the kernel's `wit/compat/module-0.6.6.wit`; its
header names the kernel it is built for, and kernel 0.13.0-alpha.3 keeps this world for modules built
against it). `i3cm/module.ts` declares two operations and the hooks that run
them on `studio:SourceFile`:

```ts
export const operations: OperationDef[] = [ { name: "checkPath", hookOnly: true }, { name: "checkUnique", hookOnly: true } ];
export const hooks: HookDef[] = [
  { type: "studio:SourceFile", on: "create", phase: "before", op: "checkPath" },
  { type: "studio:SourceFile", on: "update", phase: "before", op: "checkPath" },
  { type: "studio:SourceFile", phase: "transaction", on: ["create", "update", "attach", "link"], op: "checkUnique" },
];
```

| Operation | Phase | Runs on | Rule | Error (status) |
|---|---|---|---|---|
| `checkPath` | before | create, update | `path` is a path inside `i3cm/` | `studio.bad_path` (422) |
| `checkUnique` | transaction | create, update, attaching a type, any link of the file (such as to its module) | `path` is unique within the module | `studio.duplicate_path` (409) |

The hooks run in the kernel on every write, whichever way it comes: the workbench, the local tool,
the file system or the API. Attaching the type `studio:SourceFile` to an existing object
(`attach`) runs the `create` hooks too, with an operation of the same shape. An error stops the
whole order.

## `checkPath`

A path is relative to `i3cm/` and uses `/` as separator. It is refused if it

| `problem` | is |
|---|---|
| `empty` | empty |
| `too long` | longer than 512 characters |
| `absolute` | starting with `/` |
| `backslash` | containing `\` |
| `control character` | containing a control character |
| `empty part` | containing an empty part (`a//b`, trailing `/`) |
| `dot part` | containing a part `.` or `..` |
| `hidden part` | containing a part that starts with `.` |

`checkPath` looks only at operations that set `path`; an update that changes only `diskHash` or
the content passes without a check.

## `checkUnique`

`checkUnique` runs once at the end of a transaction and gets the list of all files it changed (the
kernel passes at most 100 per call, and calls again for more). It looks at the end state: for each
path among the files not deleted it asks once for all files with that `path` (paged, with their
module) and refuses if two of them belong to the same module and one of the two was changed. Two
files may therefore swap their paths in one order. A file that has no module yet is skipped; the
check runs again when the file is linked to its module. A change of the content alone does not run
it.

The hook does not read as the caller but as the module's carrier `studio:system`, whose profile
`studio:checker` only reads sources, from the root room down. It therefore also finds a file the caller
cannot read. The error names only the changed file, not the other file and not the module, which
the caller may not be allowed to read. A file the carrier cannot see (a hidden one, or one in a
park room or a personal room) is not checked. Any other error while reading refuses the order.

## Errors

Both errors have the kernel's error form with `params` and a `hint`:

```json
{ "error_id": "studio.bad_path",
  "description": "the path of a source file must be a relative path inside i3cm/",
  "params": { "path": "../ops/x.rs", "problem": "dot part" },
  "hint": "use a path relative to i3cm/ such as types/order.ts: forward slashes, no leading slash, no empty, '.', '..' or hidden parts",
  "status": 422 }
```

```json
{ "error_id": "studio.duplicate_path",
  "description": "another source file of the same module has this path",
  "params": { "path": "module.ts", "file": "<id>" },
  "hint": "choose another path, or change the existing file instead of adding a second one",
  "status": 409 }
```

An operation name the module does not declare answers `studio.unknown_operation` (404).

## Known limits

- For each path the check reads all files in the tenant that have it, in every module. Its time
  therefore grows with their number (one `module.ts` per module), and each call has to end within the
  kernel's limit for module code (10 s, `module.timeout`).
- The uniqueness check runs at the end of each order and there is no database constraint behind
  it: two orders running at the same time that add the same path to the same module can both pass.

## Code layout

- `ops/src/rules.rs`: the rules as plain functions (path problems, reading the kernel's JSON,
  quoting filter literals, building errors), tested on the host with `cargo test`.
- `ops/src/unique.rs`: the check behind `checkUnique`, tested on the host with a stand-in for the
  kernel's connection.
- `ops/src/lib.rs`: connects the rules to the kernel's interface (`run(conn, op, params)`), reads
  changed files with `get` and all files with a path with `query`.
