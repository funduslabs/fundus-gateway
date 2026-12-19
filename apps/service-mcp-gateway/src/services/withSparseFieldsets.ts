import {
  applySparseFieldsets,
  jsonApiMediaType,
  parseFieldsets,
  type JsonApiResource,
} from "@fundusstack/server";
import type { H3Event } from "nitro/h3";

/** A JSON:API document as the response middleware wrote it. */
interface IWrittenDocument {
  /** One resource or a page of them. */
  readonly data?: JsonApiResource | readonly JsonApiResource[] | null;
  /** Other top-level members, kept as they are. */
  readonly [member: string]: unknown;
}

/**
 * The response with only the attributes and relationships that the
 * request's `fields[<type>]` name for each resource of that type
 * (§ 8.9 (3)); a type without a fieldset is kept whole. Only a successful
 * JSON:API document is trimmed; any other response, and every response of
 * a request without `fields[…]`, is returned as it is. The headers, the
 * `ETag` of the whole resource among them, stay.
 */
export async function withSparseFieldsets(event: H3Event, response: unknown): Promise<unknown> {
  if (!(response instanceof Response) || !response.ok) return response;
  if (response.headers.get("content-type")?.startsWith(jsonApiMediaType) !== true) return response;
  const query = Object.fromEntries(new URL(event.req.url).searchParams);
  const fieldsets = parseFieldsets(query);
  if (Object.keys(fieldsets).length === 0) return response;
  const document = (await response.json()) as IWrittenDocument;
  const trim = (resource: JsonApiResource) => applySparseFieldsets({ resource, fieldsets });
  const data =
    document.data === undefined || document.data === null
      ? document.data
      : Array.isArray(document.data)
        ? document.data.map(trim)
        : trim(document.data as JsonApiResource);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(JSON.stringify({ ...document, data }), { status: response.status, headers });
}
