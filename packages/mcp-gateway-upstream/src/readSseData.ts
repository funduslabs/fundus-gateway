/**
 * The `data` of every event of a `text/event-stream`, as the stream
 * arrives: `data:` lines joined with `\n`, dispatched at a blank line.
 * `event`, `id`, `retry` and comments are ignored; an event that the stream
 * ends without a blank line is discarded, as the format defines.
 */
export async function* readSseData(chunks: AsyncIterable<Buffer>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let pending = "";
  let data: string[] = [];
  for await (const chunk of chunks) {
    let buffered = pending + decoder.decode(chunk, { stream: true });
    // A trailing `\r` may be the first half of `\r\n`; hold it until more arrives.
    const held = buffered.endsWith("\r") ? "\r" : "";
    if (held !== "") buffered = buffered.slice(0, -1);
    const lines = buffered.split(/\r\n|\r|\n/u);
    pending = (lines.pop() ?? "") + held;
    for (const line of lines) {
      if (line === "") {
        if (data.length > 0) yield data.join("\n");
        data = [];
        continue;
      }
      if (line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      if (field === "data") data.push(colon === -1 ? "" : line.slice(colon + 1).replace(/^ /u, ""));
    }
  }
}
