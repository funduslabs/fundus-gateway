import type { Template } from "./Template.ts";

/** The templates of the installation, validated at start: shipped and configured ones, by id. */
export type TemplateCatalog = ReadonlyMap<string, Template>;
