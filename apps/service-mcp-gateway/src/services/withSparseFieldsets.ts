import {
  applySparseFieldsets,
  JSON_API_MEDIA_TYPE,
  parseFieldsets,
  type IJsonApiResource,
} from "@fundusstack/server-sdk/http";
import type { H3Event } from "nitro/h3";

/**
 * Whether a member of `data` is a resource object, which has a type and an id.
 * @param value - One resource of the written document.
 * @returns `true` when it has a string `type` and `id`.
 */
function isJsonApiResource(value: unknown): value is IJsonApiResource {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    "id" in value &&
    typeof value.id === "string"
  );
}

/**
 * `data` of a written document with only the fields of the fieldsets.
 * @param data - `data` as the response middleware wrote it: a resource, a page of them or `null`.
 * @param fieldsets - The request's fieldsets.
 * @returns The trimmed resources; anything that is no resource stays as it is.
 */
function trimmedDataOf(data: unknown, fieldsets: ReturnType<typeof parseFieldsets>): unknown {
  const trim = (resource: unknown): unknown =>
    isJsonApiResource(resource) ? applySparseFieldsets({ resource, fieldsets }) : resource;
  return Array.isArray(data) ? data.map(trim) : trim(data);
}

/**
 * The response with only the attributes and relationships that the
 * request's `fields[<type>]` name for each resource of that type
 * (§ 8.9 (3)); a type without a fieldset is kept whole. Only a successful
 * JSON:API document is trimmed; any other response, and every response of
 * a request without `fields[…]`, is returned as it is. The headers, the
 * `ETag` of the whole resource among them, stay.
 *
 * @param event - The request, whose query holds the `fields[<type>]` parameters.
 * @param response - What the operation answered.
 * @returns A new response with the trimmed document, or `response` unchanged.
 */
export async function withSparseFieldsets(event: H3Event, response: unknown): Promise<unknown> {
  if (!(response instanceof Response) || !response.ok) return response;
  if (response.headers.get("content-type")?.startsWith(JSON_API_MEDIA_TYPE) !== true) return response;
  const query = Object.fromEntries(new URL(event.req.url).searchParams);
  const fieldsets = parseFieldsets(query);
  if (Object.keys(fieldsets).length === 0) return response;
  const document: unknown = await response.json();
  const trimmed =
    typeof document === "object" && document !== null && "data" in document
      ? { ...document, data: trimmedDataOf(document.data, fieldsets) }
      : document;
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(JSON.stringify(trimmed), { status: response.status, headers });
}
