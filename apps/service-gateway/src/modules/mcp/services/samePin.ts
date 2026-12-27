import type { ICallableTool } from "../interfaces/ICallableTool.ts";

/**
 * Whether a tool is still approved under the pin, the approval and the URL a call was admitted under.
 *
 * @param then - The tool as it was when the call was admitted.
 * @param now - The tool as it is read again.
 * @returns Whether the pinned hash, the approval time and the server's URL are unchanged.
 */
export function samePin(then: ICallableTool, now: ICallableTool): boolean {
  return (
    now.approvedDefinitionHash === then.approvedDefinitionHash &&
    now.approvedAt?.getTime() === then.approvedAt?.getTime() &&
    now.serverUrl === then.serverUrl
  );
}
