import type { IVersionedSettings } from "@fundusstack/mcp-gateway-sdk";

/** The settings the switch shows, and whether the session may change them. */
export interface ISecondApproverSwitchProps {
  /** The settings, at the version the switch shows. */
  readonly settings: IVersionedSettings;
  /** Whether the session holds `mcp-gateway.manage_settings`; otherwise the rule is only shown. */
  readonly canChange: boolean;
}
