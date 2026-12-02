import { FundusError } from "@funduslabs/core";

/** A virtual server id as `createId` makes it. */
const VIRTUAL_SERVER_ID = /^vsr_[0-9a-hjkmnp-tv-z]{26}$/u;

/** The id, when it is a virtual server id; anything else is refused before a request is sent. */
export function requireVirtualServerId(id: string): string {
  if (!VIRTUAL_SERVER_ID.test(id))
    throw new FundusError("bad_request", `${JSON.stringify(id)} is not the id of a virtual server.`);
  return id;
}
