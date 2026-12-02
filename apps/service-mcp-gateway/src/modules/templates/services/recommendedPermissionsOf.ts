import type { Template } from "../interfaces/Template.ts";
import type { TemplateCatalog } from "../interfaces/TemplateCatalog.ts";

/**
 * The recommended permissions of a template as the catalog ships it now,
 * with the template's current version; none for a template that is no
 * longer in the catalog (ADR 0010 §6).
 */
export function recommendedPermissionsOf(
  catalog: TemplateCatalog,
  templateId: string,
): { readonly version: number; readonly recommendations: Template["recommendedPermissions"] } | undefined {
  const template = catalog.get(templateId);
  return template === undefined
    ? undefined
    : { version: template.version, recommendations: template.recommendedPermissions };
}
