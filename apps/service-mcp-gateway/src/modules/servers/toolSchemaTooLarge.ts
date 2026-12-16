import { FundusError } from "@fundusstack/core";

/**
 * `422` `tool_schema_too_large`: a definition to approve has an input or
 * output schema above the limits for tool schemas (256 KB, 32 levels of
 * nesting), so it cannot be pinned; the approver rejects it instead.
 */
export function toolSchemaTooLarge(toolName: string): FundusError {
  return new FundusError(
    "tool_schema_too_large",
    `The tool ${toolName} has a schema above 256 KB or 32 levels of nesting, which the gateway does not pin; reject the approval instead.`,
    { status: 422 },
  );
}
