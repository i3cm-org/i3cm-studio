# i3cm-studio

Development studio module for [i3cm](https://github.com/i3cm-org/i3cm-base), a base for
functional portals (namespace `studio:`). It is a tool module that can only be activated in
development tenants.

The studio edits the declarative part of an i3cm module (types, aspects, views, profiles, rooms,
texts) in the browser, checks it with the server on every change, and shows the types as a
simplified UML diagram. Module code (operations, hooks) is written in a classic IDE; the local
`i3cm` program loads a module repository into a development tenant, saves it back and creates
scaffolds for the IDE.

This repository holds the module itself: types, profiles, room, aspect, translations, the UI
templates and, in `ops/`, the module code (Rust, WebAssembly): two hooks that keep the path of a
source file inside `i3cm/` and unique within its module. The browser components and the
`i3cm studio` / `i3cm scaffold` commands belong to the i3cm core.

- Developer documentation: [docs/developer/studio.md](docs/developer/studio.md)
- Checks without a server: `node --test test/*.test.mjs` (structure of this repository),
  `cd ops && cargo test` (rules of the module code) and the core's `typecat`
  (`node tools/typecat/typecat.mjs types --module <this repo>` in a core checkout)
- Package: a tag `v*` builds, packs and signs the module in `.github/workflows/release.yml`
  (repository secret `I3CM_SIGNING_KEY`); the package version comes from the tag

## License

Apache License 2.0, see [LICENSE](LICENSE).
