/**
 * The whole body as text.
 *
 * @param chunks - The chunks of the body.
 * @returns The body decoded as UTF-8.
 */
export async function readBodyText(chunks: AsyncIterable<Uint8Array>): Promise<string> {
  const parts: Uint8Array[] = [];
  for await (const chunk of chunks) parts.push(chunk);
  return Buffer.concat(parts).toString("utf8");
}
