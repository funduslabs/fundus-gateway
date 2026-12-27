import type { ISseFeed } from "../interfaces/ISseFeed.ts";
import type { ISseReading } from "../interfaces/ISseReading.ts";

/**
 * The `data` lines after a complete line, and the event it dispatches: a
 * blank line dispatches the `data` so far, a `data` field adds its value,
 * and comments and other fields are ignored.
 *
 * @param data - The `data` lines of the event so far.
 * @param line - The complete line, without its end.
 * @returns The `data` lines after the line, and the `data` of the event it dispatched, if any.
 */
function endLine(
  data: readonly string[],
  line: string,
): { readonly data: readonly string[]; readonly event?: string } {
  if (line === "") return data.length > 0 ? { data: [], event: data.join("\n") } : { data: [] };
  if (line.startsWith(":")) return { data };
  const colon = line.indexOf(":");
  const field = colon === -1 ? line : line.slice(0, colon);
  if (field !== "data") return { data };
  return { data: [...data, colon === -1 ? "" : line.slice(colon + 1).replace(/^ /u, "")] };
}

/**
 * Reads one decoded chunk of the stream.
 *
 * @param reading - Where the reading stands before the chunk.
 * @param text - The decoded chunk.
 * @returns Where the reading stands after the chunk, and the events it completed.
 */
function feed(reading: ISseReading, text: string): ISseFeed {
  let { line, isAfterCr, data } = reading;
  const events: string[] = [];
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
    const ended = endLine(data, line + text.slice(start, index));
    if (ended.event !== undefined) events.push(ended.event);
    data = ended.data;
    start = index + 1;
    isAfterCr = character === "\r";
    line = "";
  }
  if (start < text.length) isAfterCr = false;
  return { reading: { line: line + text.slice(start), isAfterCr, data }, events };
}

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
  let reading: ISseReading = { line: "", isAfterCr: false, data: [] };
  for await (const chunk of chunks) {
    const fed = feed(reading, decoder.decode(chunk, { stream: true }));
    reading = fed.reading;
    yield* fed.events;
  }
}
