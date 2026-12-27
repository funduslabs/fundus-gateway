import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { headerMismatch } from "../errors/headerMismatch.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import type { IParamHeaderAnnotation } from "../interfaces/IParamHeaderAnnotation.ts";
import { isObjectRecord } from "./isObjectRecord.ts";
import { paramHeaderAnnotationsOf } from "./paramHeaderAnnotationsOf.ts";

/**
 * Compares the `Mcp-Param-*` headers of a `tools/call` with the arguments
 * the pinned input schema annotates with `x-mcp-header`, as MCP 2026-07-28
 * defines, and returns the headers to
 * send upstream, by annotated name. An annotation sits on a property
 * reached from the root through `properties` keys only, nested ones
 * included. An argument with a value (not `null`) must be repeated by its
 * header: a string as it is, an integer in decimal (compared as a number),
 * a boolean as `true` or `false`. A missing or differing header, a header
 * for an absent argument, or one for no annotation is a mismatch (`400`
 * `-32020`). The check runs whether or not argument validation is on. A
 * definition whose annotations break the rules (no header name, repeated
 * in another case, outside a `properties` chain, on a type other than
 * string, integer or boolean) admits no call: it fails with
 * `500` `tool_header_annotation_invalid`, since it should not have been approved.
 *
 * @param inputSchema - The pinned input schema of the tool.
 * @param args - The arguments of the call.
 * @param sent - The `Mcp-Param-*` headers the client sent, by lower-case name; null for a value that does not decode.
 * @returns The headers to send upstream, the `-32020` mismatch, or the `tool_header_annotation_invalid` error.
 */
export function paramHeadersOf(
  inputSchema: unknown,
  args: Readonly<Record<string, unknown>>,
  sent: Readonly<Record<string, string | null>>,
): IResult<Record<string, string>, IMcpError | IRequestError> {
  const annotations = paramHeaderAnnotationsOf(inputSchema);
  if (annotations === undefined) {
    return err({
      code: "tool_header_annotation_invalid",
      detail: "The pinned input schema has an x-mcp-header annotation MCP does not allow.",
    });
  }
  // Without a prototype: a header named `__proto__` is a header like any other.
  const headers: Record<string, string> = Object.create(null);
  for (const annotation of annotations) {
    const header = headerOf(annotation, args, sent);
    if ("error" in header) return err(header.error);
    if (header.text !== undefined) headers[annotation.name] = header.text;
  }
  const expected = new Set(annotations.map((annotation) => annotation.name.toLowerCase()));
  const unexpected = Object.keys(sent).find((key) => !expected.has(key));
  if (unexpected !== undefined) return err(mismatch(unexpected, "it mirrors no argument of the tool"));
  return ok(headers);
}

/**
 * The header to send upstream for one annotated argument, checked against the header the client sent.
 *
 * @param annotation - The annotation.
 * @param args - The arguments of the call.
 * @param sent - The `Mcp-Param-*` headers the client sent, by lower-case name.
 * @returns The header text, none for an absent argument, or the `-32020` mismatch.
 */
function headerOf(
  annotation: IParamHeaderAnnotation,
  args: Readonly<Record<string, unknown>>,
  sent: Readonly<Record<string, string | null>>,
): { readonly text?: string } | { readonly error: IMcpError } {
  const key = annotation.name.toLowerCase();
  const value = valueAt(args, annotation.path);
  const header = Object.hasOwn(sent, key) ? sent[key] : undefined;
  if (value === undefined || value === null) {
    return header === undefined ? {} : { error: mismatch(annotation.name, "its argument is absent") };
  }
  const text = textOf(value, annotation.type);
  if (header === undefined || header === null || !matches(header, value, text)) {
    return { error: mismatch(annotation.name, "it must repeat its argument of the body") };
  }
  return { text: text ?? header };
}

/** The argument at a chain of property names; `undefined` when a step is missing. */
function valueAt(args: Readonly<Record<string, unknown>>, path: readonly string[]): unknown {
  let value: unknown = args;
  for (const property of path) {
    if (!isObjectRecord(value) || Array.isArray(value)) return undefined;
    if (!Object.hasOwn(value, property)) return undefined;
    value = value[property];
  }
  return value;
}

/** The header text of an argument of the annotated type; `undefined` for a value of another type. */
function textOf(value: unknown, type: IParamHeaderAnnotation["type"]): string | undefined {
  if (type === "string" && typeof value === "string") return value;
  if (type === "boolean" && typeof value === "boolean") return String(value);
  if (type === "integer" && typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  return undefined;
}

/** Whether a header repeats its argument: integers compare as numbers (`42.0` is `42`). */
function matches(header: string, value: unknown, text: string | undefined): boolean {
  if (text === undefined) return false;
  if (typeof value === "number") return header.trim() !== "" && Number(header) === value;
  return header === text;
}

/** `400` `-32020` naming an `Mcp-Param-*` header. */
function mismatch(name: string, why: string): IMcpError {
  return headerMismatch(`Mcp-Param-${name}`, `Mcp-Param-${name} does not fit the call: ${why}.`);
}
