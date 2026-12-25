import type { IToolAnswer } from "../interfaces/IToolAnswer.ts";

/** The JSON-RPC codes with which the gateway refuses a call it decided about: no grant, awaiting approval, stopped. */
const REFUSALS: readonly unknown[] = [-31001, -31002, -31003];

/** Whether a value is an object whose members can be read. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

/** The last message of an MCP answer: the only one of a JSON body, or that of the last event of a stream. */
function lastMessageOf(body: string): unknown {
  const events = body.split(/\r?\n/u).filter((line) => line.startsWith("data:"));
  try {
    return JSON.parse(events.at(-1)?.slice("data:".length) ?? body);
  } catch {
    return undefined;
  }
}

/** The text of a tool result, indented where it is JSON; undefined for a result without a text. */
function textOf(result: Readonly<Record<string, unknown>>): string | undefined {
  const content = Array.isArray(result["content"]) ? result["content"] : [];
  const first: unknown = content.find((item) => isRecord(item) && item["type"] === "text");
  if (!isRecord(first) || typeof first["text"] !== "string") return undefined;
  try {
    return JSON.stringify(JSON.parse(first["text"]), null, 2);
  } catch {
    return first["text"];
  }
}

/**
 * What came of a `tools/call`, from the body of the gateway's answer.
 * @param body The body, one JSON-RPC message or an event stream.
 * @returns The text of the tool's result, a refusal of the gateway, or a failure of anything else.
 */
export function toolAnswerOf(body: string): IToolAnswer {
  const message = lastMessageOf(body);
  if (!isRecord(message)) return { kind: "failed" };
  const { error, result } = message;
  if (isRecord(error)) return { kind: REFUSALS.includes(error["code"]) ? "refused" : "failed" };
  if (!isRecord(result) || result["isError"] === true) return { kind: "failed" };
  const text = textOf(result);
  return text === undefined ? { kind: "failed" } : { kind: "answered", text };
}
