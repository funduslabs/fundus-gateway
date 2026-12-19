import type { StubAnswer } from "./StubAnswer.ts";

/** A tool of the stub MCP server. */
export interface StubTool {
  /** Its definition as `tools/list` returns it. */
  readonly definition: { readonly name: string; readonly [field: string]: unknown };
  /** How a call is answered; a text result by default. */
  readonly answer?: StubAnswer;
}
