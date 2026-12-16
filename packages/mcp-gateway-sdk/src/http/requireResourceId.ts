import { FundusError } from "@fundusstack/core";

/** The id of a resource of the gateway: a UUIDv7 in lowercase. */
const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** The id, when it is the id of a resource of the gateway; anything else is refused before a request is sent. */
export function requireResourceId(id: string, what: string): string {
  if (!RESOURCE_ID.test(id))
    throw new FundusError("bad_request", `${JSON.stringify(id)} is not the id of ${what}.`);
  return id;
}
