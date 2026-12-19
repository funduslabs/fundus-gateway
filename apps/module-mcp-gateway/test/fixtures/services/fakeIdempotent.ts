import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeFailure } from "./fakeFailure.ts";

/**
 * Answers a create once per `Idempotency-Key` and body, like the service.
 * @param state The fake gateway's state.
 * @param request The create request.
 * @param create Creates the resource from the body and answers.
 * @returns The answer, or the replayed one.
 */
export async function fakeIdempotent(
  state: IFakeGatewayState,
  request: Request,
  create: (body: string) => Response,
): Promise<Response> {
  const body = await request.text();
  const key = request.headers.get("idempotency-key");
  const replay = key === null ? undefined : state.replays.get(key);
  if (replay !== undefined)
    return replay.body === body ? replay.answer.clone() : fakeFailure(422, "idempotency_key_reused");
  const answer = create(body);
  // Only a create that happened is replayed; a refused one may be sent again with the same key.
  if (key !== null && answer.ok) state.replays.set(key, { body, answer: answer.clone() });
  return answer;
}
