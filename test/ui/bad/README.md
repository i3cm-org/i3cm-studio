Test data only: files the kernel's checks must refuse (see `test/module.test.mjs`). They are not
part of the module and never packed.

- `foreign-tag.js`: defines a tag outside the module's namespace (`ui.tag_name`).
- `foreign-import.js`: imports something other than `@i3cm/ui` and its own files (`ui.import`).
- `script.svg`: an icon with a `<script>` element (`icon.element`).
