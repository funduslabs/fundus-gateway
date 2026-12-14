/**
 * Plugin slots the gateway's console offers, named
 * `mcp-gateway.<view>.<place>`. The props each slot passes
 * are part of this package's semver.
 */
export const slots = {
  /** Extra tabs on the detail page of a server; props: {@link ServerDetailTabsProps}. */
  serverDetailTabs: "mcp-gateway.server_detail.tabs",
} as const;
