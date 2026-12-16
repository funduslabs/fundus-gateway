import { FundusError } from "@fundusstack/core";

/**
 * `422` `tool_not_selectable`: a tool the virtual server does not select yet
 * is unknown in the tenant, or its server is not approved.
 * Both look the same, so a tool of another tenant is not revealed.
 */
export function toolNotSelectable(index: number): FundusError {
  return new FundusError(
    "tool_not_selectable",
    "The tool does not exist or its server is not approved; only tools of approved servers can be added.",
    { status: 422, details: { source: { pointer: `/data/attributes/tools/${index}/toolId` } } },
  );
}
