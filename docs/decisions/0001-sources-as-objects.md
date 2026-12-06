# 0001 — Module sources live in the tenant as objects, one per file

- Status: accepted
- Date: 2026-11-27

## Context

A module is a repository of text files: TypeScript declarations, templates, translations. To edit
and check them in the browser they must be reachable by the server. People and agents should be
able to change them with the tools they already use, and every change should be versioned and
covered by rights like any other data.

## Decision

1. A module under development is one object `studio:ModuleSource`, named like the module.
2. Each file below `i3cm/` is one object `studio:SourceFile` with a relative `path`; the object's
   content is the file itself.
3. A file is a part of its module: it moves with the module and is deleted with it. The module's
   profiles grant the same rights on both types.

## Alternatives considered

- **Each element of a module (type, attribute, view) as an object, TypeScript generated from them:**
  the studio would edit a model of its own next to the files developers and agents use; it edits
  files instead.
- **One object per module with all files in one attribute:** every change rewrites all files, and
  the file system and versions show one blob instead of files.

## Consequences

- Source files appear in the mounted file system and can be edited with any editor or Unix tool,
  with the same rights and versions as through the API.
- The kernel's history keeps every change; backup and restore cover the sources.
- Paths must be checked by the server, because any client can write them (see
  [0005](0005-path-rules-in-the-server.md)).
