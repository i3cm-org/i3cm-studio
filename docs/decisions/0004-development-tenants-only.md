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

## Consequences

- An operator who wants the studio runs a development instance, best one of its own.
- The flag is a convenience, not a security boundary.
- For the next kernel version, where the studio is planned to ship inside the kernel image, this
  decision is under review.
