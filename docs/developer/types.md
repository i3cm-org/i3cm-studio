# Types and aspect

The module's namespace is `studio:`. Its declarations live in `i3cm/types/sources.ts`,
`i3cm/aspects/sources.ts` and `i3cm/module.ts`.

## `studio:ModuleSource`

A module under development: the declarative part of one module repository, loaded into a
development tenant.

```ts
@ns("studio") @noFreeze @notClonable @iconWeight(100)   // see "Never frozen" and "Icons"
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
@ns("studio") @noFreeze @notClonable @iconWeight(50) @hasContent()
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

## Never frozen

From `0.4.0-pre.1` on, both types carry `@noFreeze` (this needs kernel 0.12.0 or later). Sources are
working material; a frozen module or file refuses every change to its attributes, content and
parts, so it could no longer be loaded or saved. A request to freeze a module or one of its files
is refused by the kernel with 409 `object.no_freeze`, even for an account that holds `freeze` on
all types. `SourceFile` carries the marker for its own sake as well: a single frozen file would
block saving and deleting its module. The kernel also allows `@noFreeze` on a part only if its
whole carries it. Neither type uses `@autoFreeze`.

`0.3.1` does not carry the marker. On kernel 0.12.0 a holder of `freeze` on all types can freeze a
source of `0.3.1`, and the marker of `0.4.0-pre.1` does not undo that. See
[decision 0011](../decisions/0011-sources-are-never-frozen.md) for what to do then.

## Never cloned

From `0.5.0-pre.4` on, both types carry `@notClonable` (kernel 0.13.0-beta.1 or later, the first that
clones objects). A copy of a module would need another name and would no longer belong to its
repository; a copy of a file would have the path of its original. The kernel refuses to clone
either with 409 `object.no_clone`. To start from an existing module, copy its repository and load it
under a new name.

## Icons

`i3cm/ui/icons/` holds three icons, `module-source.svg` and `source-file.svg` for the two types and
`studio.svg` for the page `main` (`icon` in `i3cm/module.ts`; for its row in the sidebar planned for
kernel 0.13): plain vector shapes drawn only in `currentColor`, so the frame gives them the color of the text. The aspect
`studio:sources` names them for its two types (`icons`, below), and `@iconWeight` orders the icons
of an object, highest first: a module (100) before a file (50). The kernel's `typecat` checks the
files and carries them in the catalog and the package. Kernel 0.12.6 shows the icons of an aspect
only in default views, which these types do not declare, and its tree shows no icons yet.

## Aspect `studio:sources`

The aspect lists the modules under development with their files:

```ts
export const sources = aspect("sources", {
  entry: { type: "studio:ModuleSource" },
  icons: { "studio:ModuleSource": "module-source.svg", "studio:SourceFile": "source-file.svg" },
  nodes: { … },
});
```

- Each `studio:ModuleSource` is a node with the attributes `revision`, `loadedAt`, `savedAt` and
  the number of files.
- Below it a folder `files`: copying a file into it (in the file system or the user interface)
  creates a `studio:SourceFile`.
- A tab `files` lists path and size of each file.
- Each `studio:SourceFile` appears as a file named after its content's file name.

## Room

Activation creates the room `studio`. The profiles of the module grant their rights in this room
(see [../tenant-admin/README.md](../tenant-admin/README.md)).

## Module, color and page

`i3cm/module.ts` declares the module with `mandatory: "development"`, `developmentOnly: true` and
`minKernel: "0.13.0-beta.1"` (active by itself in every development tenant and nowhere else; refused by
older kernels), the room `studio`, the two profiles for people, the profile and
the carrier of the path check, the start number 15 in the tenant's color
scheme (`color`) and one page:

```ts
export const pages: PageDef[] = [
  { name: "main", level: "work", title: "Studio", titleKey: "studio-page-main", requires: { profiles: ["studio:viewer"] } },
];
```

## Texts, templates and browser code

- `i3cm/i18n/de.ftl` and `i3cm/i18n/en.ftl` hold the labels, the page title `studio-page-main` and
  the texts of the workbench (`studio-wb-*`) in German and English.
- `i3cm/ui/studio.html` holds one template per node type of the aspect `sources` (attributes of a
  module, path of a file) and the template of the page `main`, which only places the workbench:

  ```html
  <template data-page="studio" data-name="main" data-title="Studio" data-title-key="studio-page-main">
    <studio-workbench></studio-workbench>
  </template>
  ```

- `i3cm/ui/studio.ts` is the entry of the module's browser code and defines `<studio-workbench>`;
  `i3cm/ui/sources.ts` holds its helpers without DOM (finding declarations, the content operation,
  the rules for module names and paths), `i3cm/ui/picker.ts` the picker with the search field. The
  workbench knows the studio's names itself
  (`studio:ModuleSource` with `name`, `studio:SourceFile` with `path`, the reference
  `studio:SourceFile.module` with the end `files`, the room `studio`, the check
  `/v1/catalog/check`); a test holds them against the types above. See
  [studio.md](studio.md#the-studio-page).

Up to `0.3.1` the page template placed the kernel's `<base-source-workbench>` and configured it
with these names as attributes.
