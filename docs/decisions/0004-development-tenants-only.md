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
- Up to kernel 0.11 the same switch also let the instance accept unsigned packages. From kernel
  0.12 these are two switches: `I3CM_ALLOW_DEVELOPMENT` allows development tenants,
  `I3CM_ALLOW_UNSIGNED_PACKAGES` allows unsigned module packages. The studio itself is signed from
  `0.3.1` on and needs only the first; loading one's own unsigned modules needs both.
- From kernel 0.12 an instance can also be switched to development mode later, with no way back
  (see the kernel's operator documentation).
- The decision stands with [0008](0008-studio-leaves-the-kernel-repository.md): once the studio
  ships inside the kernel image (`0.4.0`), it is active by itself in development tenants and never
  in other tenants. Until then (`0.3.x`) it is installed and activated by hand.
