import type { ProfileDef, CarrierDef, OperationDef, HookDef, PageDef, ColorDef } from "@i3cm/lib";

/**
 * The studio: a tool module for development tenants. It is active by itself in every development
 * tenant and in no other tenant (`mandatory: "development"` needs `developmentOnly: true` beside it);
 * kernels older than `minKernel` refuse the package.
 */
export const module = { name: "studio", requires: ["base"], mandatory: "development", developmentOnly: true, minKernel: "0.13.0-alpha.2" };
export const rooms: string[] = ["studio"];
/** The start number in the tenant's color scheme. */
export const color: ColorDef = { start: 15 };
export const profiles: ProfileDef[] = [
  { name: "viewer", rights: [
    { sign: "+", art: ["read"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "studio" } ] },
  { name: "developer", includes: ["studio:viewer"], rights: [
    { sign: "+", art: ["write", "create", "delete"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "studio" } ] },
  /** For the module's carrier only: reads sources in every room, so the check of paths sees them all. */
  { name: "checker", assign: "account", rights: [
    { sign: "+", art: ["read"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "root" } ] },
];
/** The identity the transaction hook reads with. It writes nothing. */
export const carriers: CarrierDef[] = [ { name: "system", profiles: ["checker"] } ];

/** The workbench, for whoever holds a profile of the studio (`developer` includes `viewer`). */
export const pages: PageDef[] = [
  { name: "main", level: "work", title: "Studio", titleKey: "studio-page-main", icon: "studio.svg", requires: { profiles: ["studio:viewer"] } },
];

/** Code in ops/: the path of a source file is a path inside i3cm/, and unique within its module. */
export const operations: OperationDef[] = [ { name: "checkPath", hookOnly: true }, { name: "checkUnique", hookOnly: true } ];
export const hooks: HookDef[] = [
  { type: "studio:SourceFile", on: "create", phase: "before", op: "checkPath" },
  { type: "studio:SourceFile", on: "update", phase: "before", op: "checkPath" },
  // once per transaction, with the list of all changed files
  { type: "studio:SourceFile", phase: "transaction", on: ["create", "update", "attach", "link"], op: "checkUnique" },
];
