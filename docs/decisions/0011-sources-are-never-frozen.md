# 0011 — Module sources are never frozen

- Status: accepted
- Date: 2026-12-07

## Context

From kernel 0.12.0 on, objects can be frozen: a frozen object refuses every change, and freezing
cannot be undone. A type can mark its objects as never frozen (`@noFreeze`) or as frozen on
creation (`@autoFreeze`). Module sources in a development tenant are working material: they are
loaded from a repository, edited, checked and saved back many times. A frozen `ModuleSource` or
`SourceFile` could never be loaded or saved again, and the only way out would be a new module
under another name.

## Decision

1. `studio:ModuleSource` and `studio:SourceFile` carry `@noFreeze`. The kernel refuses a freeze
   of either with `object.no_freeze`.
2. Both types carry it, because the kernel allows `@noFreeze` on a part only if its whole carries
   it as well.
3. Neither type uses `@autoFreeze` or derived texts.
4. The marker comes with `0.4.0`. `0.3.1` keeps the declarations of `0.3.0`, so a patch release
   does not change the catalog of the module.

## Alternatives considered

- **Leave freezing to the rights:** the profiles of the studio do not grant `freeze`, but a holder
  of `freeze` on all types (`*`) could still freeze sources by mistake, and the damage cannot be
  undone.
- **Freeze released states:** a released state of a module is its tagged package, not its sources
  in a tenant; freezing the sources would add nothing and block further work.

## Consequences

- Sources stay editable for their whole life in the tenant; history is kept by the kernel's
  versions and by the repository.
- Locks still apply: a file that another order holds cannot be written or deleted until the lock
  is released.
