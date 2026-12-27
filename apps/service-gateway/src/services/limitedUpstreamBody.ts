import type { IBodyReading } from "../interfaces/IBodyReading.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/**
 * The body, decoded by `send` as `fetch` decodes it. It ends early, with the
 * error handed to `record`, once its bytes exceed the limit or the budget.
 *
 * @param input - The request: its limits and the list's budget.
 * @param response - The answer whose body is read.
 * @param record - Keeps why the body ended early.
 * @returns The chunks of the body up to the limit.
 */
export async function* limitedUpstreamBody(
  input: IExchangeJsonRpcArgs,
  response: Response,
  record: IBodyReading["record"],
): AsyncGenerator<Uint8Array> {
  if (response.body === null) return;
  const { budget } = input;
  const maxBytes = Math.min(input.limits.maxResponseBytes, budget?.remaining ?? Number.POSITIVE_INFINITY);
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (budget !== undefined) budget.used.bytes += chunk.length;
    if (total > maxBytes) {
      record(
        upstreamError({
          code: "upstream_response_too_large",
          detail: "The upstream answer exceeded the response size limit.",
          details: { maxResponseBytes: input.limits.maxResponseBytes },
        }),
      );
      return;
    }
    yield chunk;
  }
}
