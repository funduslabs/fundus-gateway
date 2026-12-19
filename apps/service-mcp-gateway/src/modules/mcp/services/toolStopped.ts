import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-31003`: the refusal of a stopped tool, without reason, name or scope. */
export const toolStopped: JsonRpcErrorObject = {
  code: mcpErrorCodes.stopped,
  message: "An administrator has stopped this tool.",
  data: { reason: "stopped" },
};
