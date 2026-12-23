import type { ISettings } from "../interfaces/ISettings.ts";
import type { ISettingsResource } from "../interfaces/ISettingsResource.ts";

/**
 * Turns the settings of a tenant into its `settings` resource.
 *
 * @param tenantId - The tenant's ID, which is the resource's.
 * @param settings - The tenant's settings.
 * @returns The resource.
 */
export function settingsResourceOf(tenantId: string, settings: ISettings): ISettingsResource {
  return {
    type: "settings",
    id: tenantId,
    attributes: { isSecondApproverRequired: settings.isSecondApproverRequired },
  };
}
