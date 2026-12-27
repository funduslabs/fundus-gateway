import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `tool_schema_too_large`: a definition to approve has an input or
 * output schema above the limits for tool schemas (256 KB, 32 levels of
 * nesting), so it cannot be pinned; the approver rejects it instead.
 *
 * @param toolName - The tool's name at its server, named in the detail.
 * @returns The request error with a detail that tells the approver to reject instead.
 */
export function toolSchemaTooLarge(toolName: string): IRequestError {
  return {
    code: "tool_schema_too_large",
    detail: `The tool ${toolName} has a schema above 256 KB or 32 levels of nesting, which the gateway does not pin; reject the approval instead.`,
  };
}
