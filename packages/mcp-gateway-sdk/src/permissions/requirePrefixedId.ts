import { FundusError } from "@funduslabs/core";

/** The id, when it is a `createId` id with the prefix; anything else is refused before a request is sent. */
export function requirePrefixedId(id: string, prefix: string, what: string): string {
  if (!new RegExp(`^${prefix}_[0-9a-hjkmnp-tv-z]{26}$`, "u").test(id))
    throw new FundusError("bad_request", `${JSON.stringify(id)} is not the id of ${what}.`);
  return id;
}
