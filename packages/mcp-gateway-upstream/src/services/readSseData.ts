/**
 * The `data` of every event of a `text/event-stream`, as the stream
 * arrives: `data:` lines joined with `\n`, dispatched at a blank line.
 * Lines end at CRLF, LF or CR; a CR ends its line at once, and an LF right
 * after it, even in the next chunk, belongs to it. `event`, `id`, `retry`
 * and comments are ignored; an event that the stream ends without a blank
 * line is discarded, as the format defines.
 *
 * @param chunks - The bytes of the response body as they arrive.
 * @returns The `data` of each complete event, in order.
 */
export async function* readSseData(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let line = "";
  let isAfterCr = false;
  let data: string[] = [];
  for await (const chunk of chunks) {
    const text = decoder.decode(chunk, { stream: true });
    let start = 0;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (character !== "\r" && character !== "\n") continue;
      if (character === "\n" && isAfterCr && index === start && line === "") {
        // The LF of a CRLF whose CR ended the previous line.
        isAfterCr = false;
        start = index + 1;
        continue;
      }
      line += text.slice(start, index);
      start = index + 1;
      isAfterCr = character === "\r";
      if (line === "") {
        if (data.length > 0) yield data.join("\n");
        data = [];
      } else if (!line.startsWith(":")) {
        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        if (field === "data") data.push(colon === -1 ? "" : line.slice(colon + 1).replace(/^ /u, ""));
      }
      line = "";
    }
    if (start < text.length) isAfterCr = false;
    line += text.slice(start);
  }
}
