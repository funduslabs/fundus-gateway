import { FundusError } from "@funduslabs/core";

/** A re-identification id as `createId` makes it. */
const REIDENTIFICATION_ID = /^rid_[0-9a-hjkmnp-tv-z]{26}$/u;

/** The id, when it is a re-identification id; anything else is refused before a request is sent. */
export function requireReidentificationId(id: string): string {
  if (!REIDENTIFICATION_ID.test(id))
    throw new FundusError("bad_request", `${JSON.stringify(id)} is not the id of a re-identification.`);
  return id;
}
