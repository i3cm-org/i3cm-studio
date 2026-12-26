import { ns, hasContent, indexed, unique, partOf, noFreeze, notClonable, iconWeight, Ref, DateTime } from "@i3cm/lib";

/**
 * A module under development: the declarative part of one module repository (the files below
 * `i3cm/`), loaded into a development tenant. Name and required modules are read from
 * `i3cm/module.ts`; `revision` is the repository state the local tool saw when loading
 * (for example the output of `git describe`). Sources are working material and are never frozen.
 * They are not cloned either: a copy would need another name and would no longer belong to its
 * repository. Its icon comes before that of a file.
 */
@ns("studio") @noFreeze @notClonable @iconWeight(100)
export class ModuleSource {
  @unique name!: string;
  revision?: string;
  loadedAt?: DateTime;
  savedAt?: DateTime;
}

/**
 * One file of a module under development. `path` is relative to `i3cm/` (for example
 * `types/sources.ts`); the content is the file itself. `diskHash` is the SHA-256 of the file on
 * disk at the last load or save, so the local tool can warn before overwriting changes. Never
 * frozen and never cloned, like its module.
 */
@ns("studio") @noFreeze @notClonable @iconWeight(50) @hasContent()
export class SourceFile {
  @partOf module!: Ref<ModuleSource, "files", "0..n">;
  @indexed path!: string;
  diskHash?: string;
}
