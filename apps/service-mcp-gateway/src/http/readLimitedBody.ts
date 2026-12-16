import { FundusError } from "@fundusstack/core";

/**
 * Reads the bytes of a request body of the media type `contentType`, at
 * most `limit`: `415` `unsupported_media_type` for another media type,
 * `413` `request_too_large` as soon as the declared length or the bytes
 * received exceed the limit, so a large body is never held in full.
 */
export async function readLimitedBody(
  request: Request,
  input: { readonly contentType: string; readonly limit: number },
): Promise<Uint8Array> {
  const mediaType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== input.contentType) {
    throw new FundusError("unsupported_media_type", `The request body must be ${input.contentType}.`, {
      status: 415,
      details: { source: { header: "Content-Type" } },
    });
  }
  const tooLarge = () =>
    new FundusError("request_too_large", `The request body exceeds ${input.limit} bytes.`, { status: 413 });
  if (Number(request.headers.get("content-length") ?? 0) > input.limit) throw tooLarge();
  if (request.body === null) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > input.limit) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(chunk.value);
  }
  return Buffer.concat(chunks);
}
