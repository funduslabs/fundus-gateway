import type { JsonApiAnswer } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { VersionedKillSwitch } from "../interfaces/VersionedKillSwitch.ts";
import { toKillSwitch } from "./toKillSwitch.ts";

/** Sends a request answered with one kill switch and returns it with its `ETag`; an answer without one is malformed. */
export async function readVersionedKillSwitch(
  request: () => Promise<JsonApiAnswer>,
  operation: string,
): Promise<VersionedKillSwitch> {
  let etag: string | null = null;
  const killSwitch = await jsonApi.readDocument(
    async () => {
      const answer = await request();
      etag = answer.response.headers.get("etag");
      return answer;
    },
    operation,
    (value) => toKillSwitch(value, operation),
  );
  if (etag === null || etag === "") throw jsonApi.malformedAnswer(operation);
  return { ...killSwitch, etag };
}
