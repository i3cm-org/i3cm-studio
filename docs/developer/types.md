# Types and aspect

The module's namespace is `studio:`. Its declarations live in `i3cm/types/sources.ts`,
`i3cm/aspects/sources.ts` and `i3cm/module.ts`.

## `studio:ModuleSource`

A module under development: the declarative part of one module repository, loaded into a
development tenant.

```ts
@ns("studio") @noFreeze         // @noFreeze: planned with 0.4.0, see "Never frozen"
export class ModuleSource {
  @unique name!: string;        // module name, as in i3cm/module.ts
  revision?: string;            // repository state when loaded: `git describe --always --dirty`
  loadedAt?: DateTime;          // last `i3cm studio load`
  savedAt?: DateTime;           // last `i3cm studio save`
}
```

`name` is unique in the tenant: one module repository is one `ModuleSource`. Name and required
modules of a module are read from its `module.ts` and not repeated in attributes; versions come
from tags in the module repository.

## `studio:SourceFile`

One file below `i3cm/` of a module under development.

```ts
@ns("studio") @noFreeze @hasContent()   // @noFreeze: planned with 0.4.0
export class SourceFile {
  @partOf module!: Ref<ModuleSource, "files", "0..n">;
  @indexed path!: string;       // relative to i3cm/, e.g. "types/sources.ts"
  diskHash?: string;            // SHA-256 of the file on disk at the last load or save
}
```

- **Content:** the content of the object is the file itself. Every source file is therefore also a
  file in the mounted file system and can be edited there.
- **`module`:** the file is a part of its module (`@partOf`, end `files` on the module): it moves
  with the module and is deleted with it. Rights are granted per type; the profiles of the module
  give the same rights on both types.
- **`path`:** relative to `i3cm/`, with `/` as separator. The hooks of the module refuse paths
  outside `i3cm/` and a second file with the same path in the same module (see
  [operations-and-hooks.md](operations-and-hooks.md)).
- **`diskHash`:** written by the local tool at each load and save. Comparing it with the hash of
  the content in the tenant and on disk tells which side changed since then.

## Never frozen (planned with 0.4.0)

From `0.4.0` on, both types carry `@noFreeze` (this needs kernel 0.12.0 or later). Sources are
working material; a frozen module or file refuses every change to its attributes, content and
parts, so it could no longer be loaded or saved. A request to freeze a module or one of its files
is then refused by the kernel with 409 `object.no_freeze`, even for an account that holds `freeze`
on all types. `SourceFile` carries the marker for its own sake as well: a single frozen file would
block saving and deleting its module. The kernel also allows `@noFreeze` on a part only if its
whole carries it. Neither type uses `@autoFreeze`.

`0.3.1` does not carry the marker. On kernel 0.12.0 a holder of `freeze` on all types can freeze a
source of `0.3.1`, and the marker of `0.4.0` does not undo that. See
[decision 0011](../decisions/0011-sources-are-never-frozen.md) for what to do then.

## Aspect `studio:sources`

The aspect lists the modules under development with their files:

- Each `studio:ModuleSource` is a node with the attributes `revision`, `loadedAt`, `savedAt` and
  the number of files.
- Below it a folder `files`: copying a file into it (in the file system or the user interface)
  creates a `studio:SourceFile`.
- A tab `files` lists path and size of each file.
- Each `studio:SourceFile` appears as a file named after its content's file name.

## Room

Activation creates the room `studio`. The profiles of the module grant their rights in this room
(see [../tenant-admin/README.md](../tenant-admin/README.md)).

## Texts and page

- `i3cm/i18n/de.ftl` and `i3cm/i18n/en.ftl` hold the labels in German and English.
- `i3cm/ui/studio.html` holds one template per node type of the aspect `sources` (attributes of a
  module, path of a file) and the page template `data-page="studio"`. The page consists of the kernel's
  `<base-source-workbench>`, configured with the type names above, the room `studio` and the check
  URL `/v1/catalog/check`:

  ```html
  <base-source-workbench container-type="studio:ModuleSource" name-attr="name"
    file-type="studio:SourceFile" path-attr="path" file-end="files"
    file-reference="studio:SourceFile.module" room="studio" check="/v1/catalog/check">
  </base-source-workbench>
  ```
