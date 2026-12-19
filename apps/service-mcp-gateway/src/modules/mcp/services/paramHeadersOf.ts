import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { headerMismatch } from "../errors/headerMismatch.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import { PARAM_HEADER_TYPES } from "../constants/PARAM_HEADER_TYPES.ts";
import type { IParamHeaderAnnotation } from "../interfaces/IParamHeaderAnnotation.ts";
import { isObjectRecord } from "./isObjectRecord.ts";

/** An HTTP token (RFC 9110 §5.1), the characters a header name may have. */
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;

/** Keywords whose value maps names to subschemas. */
const SCHEMA_MAPS = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);

/**
 * Keywords whose value is a subschema or a list of them; instance data
 * (`const`, `enum`, `default`, `examples`) is never mistaken for a schema.
 */
const SCHEMA_KEYWORDS = new Set([
  "additionalProperties",
  "items",
  "prefixItems",
  "additionalItems",
  "contains",
  "not",
  "if",
  "then",
  "else",
  "allOf",
  "anyOf",
  "oneOf",
  "propertyNames",
  "unevaluatedItems",
  "unevaluatedProperties",
  "contentSchema",
]);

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
): IResult<Record<string, string>, IMcpError | RequestError> {
  const annotations = annotationsOf(inputSchema);
  if (annotations === undefined) {
    return err({
      code: "tool_header_annotation_invalid",
      detail: "The pinned input schema has an x-mcp-header annotation MCP does not allow.",
    });
  }
  // Without a prototype: a header named `__proto__` is a header like any other.
  const headers: Record<string, string> = Object.create(null);
  const expected = new Set<string>();
  for (const annotation of annotations) {
    const key = annotation.name.toLowerCase();
    expected.add(key);
    const value = valueAt(args, annotation.path);
    const header = Object.hasOwn(sent, key) ? sent[key] : undefined;
    if (value === undefined || value === null) {
      if (header !== undefined) return err(mismatch(annotation.name, "its argument is absent"));
      continue;
    }
    const text = textOf(value, annotation.type);
    if (header === undefined || header === null || !matches(header, value, text)) {
      return err(mismatch(annotation.name, "it must repeat its argument of the body"));
    }
    headers[annotation.name] = text ?? header;
  }
  for (const key of Object.keys(sent)) {
    if (!expected.has(key)) return err(mismatch(key, "it mirrors no argument of the tool"));
  }
  return ok(headers);
}

/** The annotations of an input schema; `undefined` when any breaks the rules of MCP 2026-07-28. */
function annotationsOf(inputSchema: unknown): IParamHeaderAnnotation[] | undefined {
  const annotations: IParamHeaderAnnotation[] = [];
  const names = new Set<string>();
  // `false` once an annotation breaks the rules.
  const visit = (node: unknown, path: readonly string[] | undefined): boolean => {
    if (Array.isArray(node)) return node.every((item) => visit(item, undefined));
    if (!isObjectRecord(node)) return true;
    const schema = node;
    if (Object.hasOwn(schema, "x-mcp-header")) {
      const name = schema["x-mcp-header"];
      const type = schema["type"];
      if (
        path === undefined ||
        path.length === 0 ||
        typeof name !== "string" ||
        !TOKEN.test(name) ||
        names.has(name.toLowerCase()) ||
        !isParamHeaderType(type)
      ) {
        return false;
      }
      names.add(name.toLowerCase());
      annotations.push({ name, path, type });
    }
    for (const [keyword, child] of Object.entries(schema)) {
      if (!isObjectRecord(child)) continue;
      if (SCHEMA_MAPS.has(keyword) && !Array.isArray(child)) {
        for (const [property, subschema] of Object.entries(child)) {
          // Only a chain of `properties` keys keeps an annotation reachable.
          const nested = keyword === "properties" && path !== undefined ? [...path, property] : undefined;
          if (!visit(subschema, nested)) return false;
        }
      } else if (SCHEMA_KEYWORDS.has(keyword) && !visit(child, undefined)) {
        return false;
      }
    }
    return true;
  };
  return visit(inputSchema, []) ? annotations : undefined;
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

/** Whether an annotated argument's declared type is one a header may mirror. */
function isParamHeaderType(type: unknown): type is IParamHeaderAnnotation["type"] {
  return PARAM_HEADER_TYPES.some((headerType) => headerType === type);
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
