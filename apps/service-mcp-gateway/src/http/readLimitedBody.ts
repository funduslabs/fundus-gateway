import { FundusError } from "@funduslabs/core";

/**
 * Reads a request body of the media type `contentType` as UTF-8 text, at
 * most `limit` bytes: `415` `unsupported_media_type` for another media
 * type, `413` `request_too_large` as soon as the declared length or the
 * bytes received exceed the limit, so a large body is never held in full.
 * Bytes that are not UTF-8 are replaced, which no JSON parser accepts as
 * the original text.
 */
export async function readLimitedBody(
  request: Request,
  input: { readonly contentType: string; readonly limit: number },
): Promise<string> {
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
  if (request.body === null) return "";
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
  return Buffer.concat(chunks).toString("utf8");
}
