# The studio module

## Purpose

The studio lets a module developer, or a tenant administrator building a customizing module,
work on the declarative part of an i3cm module in a development tenant:

* **Edit:** below, three columns. Left the packages of the catalog (the module being edited is
  writable, all others read only) with their types, aspects, profiles and rooms. In the middle the
  editor, switching between *type* (`i3cm/types/`, `i3cm/module.ts`), *aspect* (`i3cm/aspects/`)
  and *view* (`i3cm/ui/<ns>.html`), each with its own background. Right the issues of the
  TypeScript compiler, `typecat` and the server's catalog checker; choosing one opens the place.
* **UML:** above, a simplified class diagram of the catalog. Its context menu shows referenced or
  referencing types; from the editor a type can be shown there to set a reference to it.
* **Load and save:** the sources are the files below `i3cm/` of the module repository. The local
  program copies them into the tenant and back, without merging.

## Activation

The module declares `developmentOnly: true`: the tenant administrator can activate it only in a
development tenant, which the operator must allow for the instance. Activation creates the room
`studio` and the profiles:

| Profile | Rights |
|---|---|
| `studio:viewer` | read modules under development and their files |
| `studio:developer` | also create, change and delete them (includes `studio:viewer`) |

The source check of the server is available to whoever may write `studio:SourceFile`.

## Types

```ts
@ns("studio")
export class ModuleSource {
  @unique name!: string;        // module name, as in i3cm/module.ts
  revision?: string;            // repository state when loaded, e.g. `git describe`
  loadedAt?: DateTime;
  savedAt?: DateTime;
}

@ns("studio") @hasContent()
export class SourceFile {
  @partOf module!: Ref<ModuleSource, "files", "0..n">;
  @indexed path!: string;       // relative to i3cm/, e.g. "types/sources.ts"
  diskHash?: string;            // SHA-256 of the file on disk at the last load or save
}
```

The content of a `SourceFile` is the file itself, so every source file is also a file in the
mounted file system and can be edited there. Name and required modules of a module live only in
its `module.ts`; versions come from tags in the module repository.

## Aspect `studio:sources`

Modules under development with a folder `files` (copying a file into it creates a source file)
and a tab listing path and size of each file.

## The studio page

`i3cm/ui/studio.html` holds the page template `data-page="studio"`. It consists of the core's
`<base-source-workbench>`, configured with the type names above and the check URL
`/v1/catalog/check`; the core's UI documentation describes the component.

## Working with a repository

In the module repository (recognised by `i3cm/module.ts`), after `i3cm-init` for the development
tenant:

```sh
i3cm studio load      # tenant := files below i3cm/
i3cm studio status    # per file: same, changed in tenant, changed on disk, ...
i3cm studio save      # files below i3cm/ := tenant
```

Each command stops instead of throwing away changes the other side made since the last load or
save; `--force` goes on. Commit with git as usual and tag a version; the CI builds the package
from the repository.

Scaffolds for the IDE: `i3cm scaffold ops --lang rust` (module code as a WebAssembly component)
and `i3cm scaffold ui` (one template per aspect and node type).

## Not part of the studio

The studio does not put the types of a module under development into force in the tenant; to
try a module with data, build its package, install it and activate it in a development tenant.
It does not run module code.
