import type { ProfileDef, OperationDef, HookDef } from "@i3cm/lib";

/** The studio: a tool module for development tenants. */
export const module = { name: "studio", requires: ["base"], developmentOnly: true };
export const rooms: string[] = ["studio"];
export const profiles: ProfileDef[] = [
  { name: "viewer", rights: [
    { sign: "+", art: ["read"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "studio" } ] },
  { name: "developer", includes: ["studio:viewer"], rights: [
    { sign: "+", art: ["write", "create", "delete"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "studio" } ] },
];

/** Code in ops/: the path of a source file is a path inside i3cm/, and unique within its module. */
export const operations: OperationDef[] = [ { name: "checkPath" }, { name: "checkUnique" } ];
export const hooks: HookDef[] = [
  { type: "studio:SourceFile", on: "create", phase: "before", op: "checkPath" },
  { type: "studio:SourceFile", on: "update", phase: "before", op: "checkPath" },
  { type: "studio:SourceFile", on: "create", phase: "commit", op: "checkUnique" },
  { type: "studio:SourceFile", on: "update", phase: "commit", op: "checkUnique" },
  { type: "studio:SourceFile", on: "link", end: "module", phase: "commit", op: "checkUnique" },
];
