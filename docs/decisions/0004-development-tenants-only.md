# 0004 — The studio runs only in development tenants

- Status: accepted
- Date: 2026-11-27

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
  recommended, because such an instance also accepts unsigned packages.
- The flag is a convenience, not a security boundary.
- For the next kernel version, where the studio is planned to ship inside the kernel image (see
  [0008](0008-studio-leaves-the-kernel-repository.md)), this decision is under review.
