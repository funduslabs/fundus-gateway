import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * `-32603`: the tool's approved input schema admits no call, since the
 * gateway cannot check arguments or headers against it.
 */
export function schemaUnusable(exposedName: string): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.internalError,
    message: `The approved input schema of ${exposedName} cannot be checked by the MCP gateway; ask an administrator to review the tool.`,
    data: { reason: "input_schema_unusable" },
  };
}
