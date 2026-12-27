import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `tool_not_selectable`: a tool the virtual server does not select yet
 * is unknown in the tenant, or its server is not approved.
 * Both look the same, so a tool of another tenant is not revealed.
 *
 * @param index - The position of the tool in the request's `tools`.
 * @returns The request error, pointing at that tool's ID.
 */
export function toolNotSelectable(index: number): IRequestError {
  return {
    code: "tool_not_selectable",
    detail:
      "The tool does not exist or its server is not approved; only tools of approved servers can be added.",
    source: { pointer: `/data/attributes/tools/${index}/toolId` },
  };
}
