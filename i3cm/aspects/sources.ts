import { aspect } from "@i3cm/lib";

/** Modules under development with their files; the files are editable through the API and FUSE. */
export const sources = aspect("sources", {
  entry: { type: "studio:ModuleSource" },
  icons: { "studio:ModuleSource": "module-source.svg", "studio:SourceFile": "source-file.svg" },
  nodes: {
    "studio:ModuleSource": {
      attributes: { revision: "revision", loadedAt: "loadedAt", savedAt: "savedAt", fileCount: "files.count()" },
      subNodes: { files: { path: "files", folder: true, dropType: "studio:SourceFile" } },
      tabs: { files: { path: "files", columns: { path: "path", size: "_content.size" } } },
    },
    "studio:SourceFile": {
      attributes: { path: "path" },
      files: { "{_content.filename}": "_content" },
    },
  },
});
