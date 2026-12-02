import { FundusError } from "@funduslabs/core";

/** An approval id as `createId` makes it. */
const APPROVAL_ID = /^apv_[0-9a-hjkmnp-tv-z]{26}$/u;

/** The id, when it is an approval id; anything else is refused before a request is sent. */
export function requireApprovalId(id: string): string {
  if (!APPROVAL_ID.test(id))
    throw new FundusError("bad_request", `${JSON.stringify(id)} is not the id of an approval.`);
  return id;
}
