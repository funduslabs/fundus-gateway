import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IReadSettings } from "./IReadSettings.ts";
import type { ISettingChange } from "./ISettingChange.ts";
import type { ISettings } from "./ISettings.ts";
import type { ISettingsWrite } from "./ISettingsWrite.ts";
import type { IVersionedSettings } from "./IVersionedSettings.ts";

/**
 * The settings of the tenant's gateway, `/v1/settings`: read with
 * `mcp-gateway.manage_settings` or `mcp-gateway.read_audit`, changed only
 * with `mcp-gateway.manage_settings`.
 */
export interface ISettingsResource {
  /** `GET /v1/settings`: the settings with their `ETag` and how many people may approve servers. */
  readonly get: (options?: IRequestSettings) => Promise<IResult<IReadSettings, IApiError>>;
  /**
   * `PATCH /v1/settings`: changes the settings of the tenant `id`. Open approval requests keep the rules they were
   * opened with. `403` `permission_missing`, `412` when they changed since.
   */
  readonly update: (
    id: string,
    changes: Partial<Omit<ISettings, "id">>,
    options: ISettingsWrite,
  ) => Promise<IResult<IVersionedSettings, IApiError>>;
  /** `GET /v1/setting-changes`: every change of the settings, newest first; sort field `changedAt`. */
  readonly changes: IListOperations<ISortedListSelection<Readonly<Record<never, never>>>, ISettingChange>;
}
