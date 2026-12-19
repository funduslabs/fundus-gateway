import type { ITemplate } from "../../../interfaces/ITemplate.ts";
import type { ITemplateResource } from "../interfaces/ITemplateResource.ts";

/**
 * Turns a template into its `templates` resource: the id, and everything else as attributes.
 *
 * @param template - The catalog template.
 * @returns The resource with the template's ID and its other fields as attributes.
 */
export function templateResourceOf(template: ITemplate): ITemplateResource {
  const { id, ...attributes } = template;
  return { type: "templates", id, attributes };
}
