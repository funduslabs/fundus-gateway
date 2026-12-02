import { atlassianRovoTemplate } from "./atlassianRovoTemplate.ts";
import { serviceNowTemplate } from "./serviceNowTemplate.ts";

/**
 * The templates that ship with the product (ADR 0010 §1), one file per
 * vendor template in this folder, validated at start by `templateSchema`.
 * Vendor templates are added by their own work (FUN-86, FUN-87, FUN-108).
 */
export const shippedTemplates: readonly unknown[] = [atlassianRovoTemplate, serviceNowTemplate];
