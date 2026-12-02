/**
 * The `data` of every event of a `text/event-stream`, as the stream
 * arrives: `data:` lines joined with `\n`, dispatched at a blank line.
 * `event`, `id`, `retry` and comments are ignored.
 */
export async function* readSseData(chunks: AsyncIterable<Buffer>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let pending = "";
  let data: string[] = [];
  const lineOf = function* (text: string, final: boolean): Generator<string> {
    let buffered = pending + text;
    // A trailing `\r` may be the first half of `\r\n`; hold it until more arrives.
    const held = !final && buffered.endsWith("\r") ? "\r" : "";
    if (held !== "") buffered = buffered.slice(0, -1);
    const lines = buffered.split(/\r\n|\r|\n/u);
    pending = final ? "" : (lines.pop() ?? "") + held;
    yield* lines;
  };
  const take = (line: string): string | undefined => {
    if (line === "") {
      const event = data.length > 0 ? data.join("\n") : undefined;
      data = [];
      return event;
    }
    if (line.startsWith(":")) return undefined;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /u, "");
    if (field === "data") data.push(value);
    return undefined;
  };
  for await (const chunk of chunks) {
    for (const line of lineOf(decoder.decode(chunk, { stream: true }), false)) {
      const event = take(line);
      if (event !== undefined) yield event;
    }
  }
  for (const line of lineOf(decoder.decode(), true)) {
    const event = take(line);
    if (event !== undefined) yield event;
  }
}
