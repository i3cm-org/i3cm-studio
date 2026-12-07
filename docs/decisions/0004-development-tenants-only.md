# 0004 — The studio runs only in development tenants

- Status: accepted
- Date: 2026-11-27 (updated 2026-12-07)

## Context

The studio writes module sources and offers a source check that builds arbitrary declarations on
the server. That belongs where modules are written, not where a business works.

## Decision

1. The module declares `developmentOnly: true`; the kernel lets a tenant administrator activate it
   only in a development tenant.
2. Development tenants exist only on instances where the operator allows them.

## Alternatives considered

- **A locked development mode inside a production tenant:** dropped; a mode that only hides
  modules is no real protection.
- **The studio only on separate development instances, enforced by the kernel:** not required; a
  development tenant is a property of the tenant. Running such tenants on an instance of their own
  is recommended to operators, not enforced.

## Consequences

- An operator who wants the studio allows development tenants; an instance of their own is
  recommended.
- The flag is a convenience, not a security boundary.
- Up to kernel 0.12.0 the same switch also lets the instance accept unsigned packages. Planned
  for a later 0.12 release, not yet available: a separate switch for unsigned packages, and
  switching an existing instance to development mode later, with no way back.
- The decision stands with [0008](0008-studio-leaves-the-kernel-repository.md). Planned with
  `0.4.0`: the studio ships inside the kernel image and is active by itself in development tenants
  and never in other tenants. Until then (`0.3.x`) it is installed and activated by hand.
