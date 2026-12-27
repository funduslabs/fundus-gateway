/** How the stub MCP server answers a `tools/call` of one tool. */
export interface StubAnswer {
  /** The tool result; by default a text content naming the tool and its arguments. */
  readonly result?: Record<string, unknown>;
  /** A JSON-RPC error instead of a result. */
  readonly error?: { readonly code: number; readonly message: string; readonly data?: unknown };
  /** Answer on a `text/event-stream` instead of a JSON body. */
  readonly stream?: boolean;
  /** `notifications/progress` sent on the stream before the answer. */
  readonly progress?: number;
  /** Wait this long before answering (on a stream: after the progress notifications). */
  readonly delayMs?: number;
  /** Bytes of padding added to the result (`_meta.padding`), for size limits. */
  readonly padBytes?: number;
  /** Compress the answer with gzip. */
  readonly gzip?: boolean;
  /**
   * Raw chunks of the event stream, written as they are with a short pause
   * between them, instead of the generated stream. In a string `{id}`
   * stands for the request's JSON-RPC id, `{answer}` for the whole answer,
   * and `{answerStart}` and `{answerEnd}` for its two parts, between which a
   * line may break. A list of bytes allows splitting a character.
   * For tests of the stream's framing.
   */
  readonly frames?: readonly (string | readonly number[])[];
  /** Answer with this HTTP status instead: with the `error` as JSON when there is one, else with plain text. */
  readonly status?: number;
}
