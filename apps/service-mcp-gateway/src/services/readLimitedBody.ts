import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../errors/requestErrorOf.ts";

/** `413` `request_too_large`: the body exceeds the limit. */
function tooLarge(limit: number): IRequestError {
  return { code: "request_too_large", detail: `The request body exceeds ${limit} bytes.` };
}

/**
 * Reads the bytes of a request body of the media type `contentType`, at
 * most `limit`: `415` `unsupported_media_type` for another media type,
 * `413` `request_too_large` as soon as the declared length or the bytes
 * received exceed the limit, so a large body is never held in full; a body
 * that cannot be read is `500` `internal`.
 *
 * @param request - The request whose body is read.
 * @param input - The required media type and the most bytes the body may have.
 * @returns The body's bytes, empty without a body, or the error.
 */
export async function readLimitedBody(
  request: Request,
  input: { readonly contentType: string; readonly limit: number },
): Promise<IResult<Uint8Array, IRequestError>> {
  const mediaType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== input.contentType) {
    return err({
      code: "unsupported_media_type",
      detail: `The request body must be ${input.contentType}.`,
      source: { header: "Content-Type" },
    });
  }
  if (Number(request.headers.get("content-length") ?? 0) > input.limit) return err(tooLarge(input.limit));
  const { body } = request;
  if (body === null) return ok(new Uint8Array(0));
  const read = await attempt(async (): Promise<Uint8Array | undefined> => {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = body.getReader();
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > input.limit) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(chunk.value);
    }
    return Buffer.concat(chunks);
  });
  if (!read.isOk) return err(requestErrorOf(read.error));
  return read.value === undefined ? err(tooLarge(input.limit)) : ok(read.value);
}
