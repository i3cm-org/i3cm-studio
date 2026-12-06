# 0006 — Server and tenant per repository, tokens per server and tenant outside it

- Status: accepted
- Date: 2026-11-27

## Context

A developer often works on several module repositories against different development tenants. One
global configuration makes it easy to load a module into the wrong tenant, or to use the token of
one tenant for another.

## Decision

1. `i3cm studio register` writes server and tenant into `.i3cm/studio.toml` of the repository,
   after checking that the tenant is a development tenant. The file never holds a token and is
   added to `.gitignore`.
2. Tokens are stored per server and tenant in the user's configuration directory, with private
   file permissions.
3. Environment variables come first, then the repository file, then the user's configuration; a
   source that covers another one says so.
4. `-C <path>` names the repository instead of changing directory, as with git.

## Alternatives considered

- **One token per host:** a repository for tenant B could act with the token of tenant A.
- **Tokens in the repository:** they would end up in commits.

## Consequences

- `status` names server and tenant before any load or save writes.
- Setting up a repository is one command; nothing secret is ever written into it.
