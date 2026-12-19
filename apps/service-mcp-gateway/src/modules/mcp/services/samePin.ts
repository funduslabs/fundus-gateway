import type { CallableTool } from "../interfaces/CallableTool.ts";

/** Whether a tool is still approved under the pin, the approval and the URL a call was admitted under. */
export function samePin(then: CallableTool, now: CallableTool): boolean {
  return (
    now.approvedDefinitionHash === then.approvedDefinitionHash &&
    now.approvedAt?.getTime() === then.approvedAt?.getTime() &&
    now.serverUrl === then.serverUrl
  );
}
