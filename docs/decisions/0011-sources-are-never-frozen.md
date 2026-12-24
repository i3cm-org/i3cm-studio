# 0011 — Module sources are never frozen

- Status: accepted
- Date: 2026-12-07 (updated 2026-12-16)

## Context

From kernel 0.12.0 on, objects can be frozen. A frozen object refuses changes to its attributes,
its content and its parts, and freezing cannot be undone. A type can mark its objects as never
frozen (`@noFreeze`) or as frozen on creation (`@autoFreeze`). Module sources in a development
tenant are working material: they are loaded from a repository, edited, checked and saved back
many times. A frozen `ModuleSource` or `SourceFile` could no longer be loaded or saved; the way
out would be an operator removing the module from the tenant for good, or a new module under
another name.

## Decision

1. `studio:ModuleSource` and `studio:SourceFile` carry `@noFreeze`. The kernel refuses a freeze
   of either with 409 `object.no_freeze`, also for an account that holds `freeze` on all types.
2. Both types carry it. The file needs it for its own sake, because a single frozen file would
   block saving and deleting its module; and the kernel allows `@noFreeze` on a part only if its
   whole carries it as well.
3. Neither type uses `@autoFreeze`.
4. The marker comes with `0.4.0`. `0.3.1` keeps the declarations of `0.3.0`, so a patch release
   does not change the catalog of the module.

## Alternatives considered

- **Leave freezing to the rights:** the profiles of the studio do not grant `freeze`, but a holder
  of `freeze` on all types could still freeze sources by mistake, and the damage cannot be undone.
- **A hook on `freeze` that refuses:** it needs module code and one hook per type, and a missing
  hook goes unnoticed. The marker is declarative, and the kernel checks it for the object and all
  its parts.
- **Freeze released states:** a released state of a module is its tagged package, not its sources
  in a tenant; freezing the sources would add nothing and block further work.

## Consequences

- Sources stay editable for their whole life in the tenant; history is kept by the kernel's
  versions and by the repository.
- A type of another module cannot take sources as parts: the kernel refuses such a declaration
  when it builds the catalog, and refuses a freeze that would take a source along with
  `object.no_freeze`.
- Locks still apply: a file locked by another holder cannot be written or deleted until the lock
  is released or expires.
- A source frozen while `0.3.x` was installed stays frozen after an upgrade to a later version;
  the marker does not thaw it. Such a module can only be saved to the repository and removed by an operator
  (`purge-object` on the module, which takes its files along), then loaded again.
- The marker is first published in the pre-release `0.4.0-pre.1`.
