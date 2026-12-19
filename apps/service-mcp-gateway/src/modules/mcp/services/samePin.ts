import type { ICallableTool } from "../interfaces/ICallableTool.ts";

/** Whether a tool is still approved under the pin, the approval and the URL a call was admitted under. */
export function samePin(then: ICallableTool, now: ICallableTool): boolean {
  return (
    now.approvedDefinitionHash === then.approvedDefinitionHash &&
    now.approvedAt?.getTime() === then.approvedAt?.getTime() &&
    now.serverUrl === then.serverUrl
  );
}
