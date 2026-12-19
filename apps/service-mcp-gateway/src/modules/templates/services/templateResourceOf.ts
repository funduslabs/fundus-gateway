import type { ITemplate } from "../../../interfaces/ITemplate.ts";
import type { ITemplateResource } from "../interfaces/ITemplateResource.ts";

/** Turns a template into its `templates` resource: the id, and everything else as attributes. */
export function templateResourceOf(template: ITemplate): ITemplateResource {
  const { id, ...attributes } = template;
  return { type: "templates", id, attributes };
}
