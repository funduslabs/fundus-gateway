import { attemptSync, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IBodyReading } from "../interfaces/IBodyReading.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { discardBody } from "./discardBody.ts";
import { isJsonObject } from "./isJsonObject.ts";
import { limitedUpstreamBody } from "./limitedUpstreamBody.ts";
import { jsonRpcOutcomeOf } from "./jsonRpcOutcomeOf.ts";
import { readSseData } from "./readSseData.ts";
import { relayProgress } from "./relayProgress.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/**
 * What one event of the stream means for the request: its answer, an
 * error, or nothing, for progress and messages that are dropped.
 *
 * @param input - The request: its id, its progress token and `onProgress`.
 * @param data - The `data` of the event.
 * @returns The answer or error the event stands for, or `undefined` to read on.
 */
function outcomeOfEvent(
  input: IExchangeJsonRpcArgs,
  data: string,
): IResult<IUpstreamOutcome, IUpstreamError> | undefined {
  const message = attemptSync((): unknown => JSON.parse(data));
  if (!message.isOk) {
    return err(
      upstreamError({
        code: "upstream_protocol_error",
        detail: "The upstream server sent an event that is not JSON.",
      }),
    );
  }
  const parsed = message.value;
  if (!isJsonObject(parsed) || parsed["jsonrpc"] !== "2.0") return undefined;
  if ("method" in parsed) {
    relayProgress(input, parsed);
    return undefined;
  }
  if (!("result" in parsed) && !("error" in parsed)) return undefined;
  const outcome = jsonRpcOutcomeOf(data, input.message.id, false);
  if (outcome === undefined) {
    return err(
      upstreamError({
        code: "upstream_protocol_error",
        detail: "The upstream server answered another request on the stream.",
      }),
    );
  }
  return ok(outcome);
}

/**
 * Reads the events of the stream until one answers the request.
 *
 * @param input - The request.
 * @param response - The answer whose body is the stream.
 * @param reading - The request's signal, the body failure and how a rejection maps.
 * @returns The answer or error of the stream.
 */
async function readStream(
  input: IExchangeJsonRpcArgs,
  response: Response,
  reading: IBodyReading,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  for await (const data of readSseData(limitedUpstreamBody(input, response, reading.record))) {
    if (reading.signal.aborted) return err(reading.fail(reading.signal.reason));
    const outcome = outcomeOfEvent(input, data);
    if (outcome !== undefined) return outcome;
  }
  if (reading.failure.error !== undefined) return err(reading.failure.error);
  return err(
    upstreamError({ code: "upstream_unreachable", detail: "The upstream stream ended before its answer." }),
  );
}

/**
 * The answer on an event stream; progress for the request is relayed, everything else dropped.
 *
 * @param input - The request.
 * @param response - The answer whose body is the stream.
 * @param reading - The request's signal, the body failure and how a rejection maps.
 * @returns The answer or error of the stream.
 */
export async function upstreamStreamAnswerOf(
  input: IExchangeJsonRpcArgs,
  response: Response,
  reading: IBodyReading,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  try {
    return await readStream(input, response, reading);
  } finally {
    discardBody(response);
  }
}
