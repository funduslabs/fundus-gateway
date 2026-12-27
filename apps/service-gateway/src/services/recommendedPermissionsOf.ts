import type { ITemplate } from "../interfaces/ITemplate.ts";
import type { ITemplateCatalog } from "../interfaces/ITemplateCatalog.ts";

/**
 * The recommended permissions of a template as the catalog ships it now,
 * with the template's current version; none for a template that is no
 * longer in the catalog.
 *
 * @param catalog - The loaded template catalog.
 * @param templateId - The ID of the template.
 * @returns The version and recommendations, or `undefined` for a template that is not in the catalog.
 */
export function recommendedPermissionsOf(
  catalog: ITemplateCatalog,
  templateId: string,
): { readonly version: number; readonly recommendations: ITemplate["recommendedPermissions"] } | undefined {
  const template = catalog.get(templateId);
  return template === undefined
    ? undefined
    : { version: template.version, recommendations: template.recommendedPermissions };
}
