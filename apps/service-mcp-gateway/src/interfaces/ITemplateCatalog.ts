import type { ITemplate } from "./ITemplate.ts";

/** The templates of the installation, validated at start: shipped and configured ones, by id. */
export interface ITemplateCatalog extends ReadonlyMap<string, ITemplate> {}
