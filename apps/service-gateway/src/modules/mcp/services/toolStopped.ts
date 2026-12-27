import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/** `-31003`: the refusal of a stopped tool, without reason, name or scope. */
export const toolStopped: IJsonRpcErrorObject = {
  code: MCP_ERROR_CODES.stopped,
  message: "An administrator has stopped this tool.",
  data: { reason: "stopped" },
};
