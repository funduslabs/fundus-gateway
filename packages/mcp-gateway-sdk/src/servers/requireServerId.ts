import { FundusError } from "@funduslabs/core";

/** A server id as `createId` makes it. */
const SERVER_ID = /^srv_[0-9a-hjkmnp-tv-z]{26}$/u;

/** The id, when it is a server id; anything else is refused before a request is sent. */
export function requireServerId(id: string): string {
  if (!SERVER_ID.test(id))
    throw new FundusError("bad_request", `${JSON.stringify(id)} is not the id of a server.`);
  return id;
}
