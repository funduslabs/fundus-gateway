import type { Template } from "../../../interfaces/Template.ts";
import type { TemplateResource } from "../interfaces/TemplateResource.ts";

/** Turns a template into its `templates` resource: the id, and everything else as attributes. */
export function templateResourceOf(template: Template): TemplateResource {
  const { id, ...attributes } = template;
  return { type: "templates", id, attributes };
}
