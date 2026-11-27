import type { ProfileDef } from "@i3cm/lib";

/** The studio: a tool module for development tenants. */
export const module = { name: "studio", requires: ["base"], developmentOnly: true };
export const rooms: string[] = ["studio"];
export const profiles: ProfileDef[] = [
  { name: "viewer", rights: [
    { sign: "+", art: ["read"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "studio" } ] },
  { name: "developer", includes: ["studio:viewer"], rights: [
    { sign: "+", art: ["write", "create", "delete"], types: ["studio:ModuleSource", "studio:SourceFile"], room: "studio" } ] },
];
