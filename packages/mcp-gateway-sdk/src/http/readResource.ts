import type { JsonApiAnswer } from "../interfaces/JsonApiAnswer.ts";
import { answerOf } from "./answerOf.ts";
import { malformedAnswer } from "./malformedAnswer.ts";
import { toGatewayError } from "./toGatewayError.ts";

/**
 * Sends a read of one resource and returns the resource object of the
 * JSON:API document answered, read with `toItem`.
 */
export async function readResource<TResource>(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
  toItem: (value: unknown) => TResource,
): Promise<TResource> {
  const { data, error, response } = await answerOf(request());
  if (!response.ok) throw toGatewayError(response, error);
  if (typeof data !== "object" || data === null || !("data" in data)) throw malformedAnswer(operation);
  return toItem(data.data);
}
