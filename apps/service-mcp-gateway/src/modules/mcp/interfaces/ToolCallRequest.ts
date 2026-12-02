import type { CallableTool } from "../../servers/index.ts";

/** A `tools/call` once its tool is resolved: what each step of the call path reads (ADR 0017 §2). */
export interface ToolCallRequest {
  /** The name the client called, the tool's exposed name in the virtual server. */
  readonly exposedName: string;
  /** The tool and its server, as stored when the call was admitted. */
  readonly tool: CallableTool;
  /** The arguments, `{}` when the client sent none. */
  readonly arguments: Readonly<Record<string, unknown>>;
  /** The client's progress token; progress for it is relayed. */
  readonly progressToken?: string | number;
}
