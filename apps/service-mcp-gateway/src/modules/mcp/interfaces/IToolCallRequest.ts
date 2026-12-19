import type { ICallableTool } from "./ICallableTool.ts";

/** A `tools/call` once its tool is resolved: what each step of the call path reads. */
export interface IToolCallRequest {
  /** The name the client called, the tool's exposed name in the virtual server. */
  readonly exposedName: string;
  /** The tool and its server, as stored when the call was admitted. */
  readonly tool: ICallableTool;
  /** The arguments, `{}` when the client sent none. */
  readonly arguments: Readonly<Record<string, unknown>>;
  /** The client's progress token; progress for it is relayed. */
  readonly progressToken?: string | number;
}
