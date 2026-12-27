import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS, spiceDbPermissionNameOf } from "@fundusstack/gateway-sdk/contracts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { productPlatformClientOf } from "../../../services/productPlatformClientOf.ts";
import type { SERVER_APPROVER_COUNTS } from "../constants/SERVER_APPROVER_COUNTS.ts";

/** People asked about per request to the platform. */
const PEOPLE_PER_PAGE = 100;
/** The most pages read, so a large organisation does not hold up the settings. */
const MAX_PAGES = 20;

/**
 * Whether no, one or several active people of the tenant may approve
 * servers, through whichever role or team. The people are listed as the
 * platform shows them to the caller; whether each may approve is asked
 * with the gateway's own credential. Nobody is named, and a check that
 * fails is only `unknown`, since the settings do not depend on it.
 *
 * @param context - The request, with the caller who may read the directory or not.
 * @returns `none`, `one`, `several`, or `unknown` when it could not be found out.
 */
export async function serverApproversOf(
  context: IRequestContext,
): Promise<(typeof SERVER_APPROVER_COUNTS)[number]> {
  let after: string | undefined;
  let count = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const read = await approversOfPage(context, after);
    if (!read.isOk) {
      context.logger.info("people who may approve servers not readable", errorFieldsOf(read.error));
      return "unknown";
    }
    count += read.value.count;
    if (count > 1) return "several";
    after = read.value.after;
    if (after === undefined) return count === 1 ? "one" : "none";
  }
  return "unknown";
}

/**
 * How many people of one page of the directory may approve servers.
 *
 * @param context - The request, with the caller and the gateway's own credential.
 * @param after - The cursor of the page; undefined reads the first.
 * @returns The number and the cursor of the next page, or the platform's error.
 */
async function approversOfPage(
  context: IRequestContext,
  after: string | undefined,
): Promise<IResult<{ readonly count: number; readonly after: string | undefined }, unknown>> {
  const people = await callerPlatformClientOf(context).users.page({
    filter: { status: ["active"] },
    pageSize: PEOPLE_PER_PAGE,
    ...(after === undefined ? {} : { after }),
  });
  if (!people.isOk) return people;
  const { items } = people.value;
  if (items.length === 0) return ok({ count: 0, after: undefined });
  const allowed = await productPlatformClientOf(context).authz.evaluate({
    checks: items.map((user) => ({
      resource: `tenant:${context.caller.tenantId}`,
      permission: spiceDbPermissionNameOf(PERMISSIONS.approveServers),
      subject: `user:${user.id}`,
    })),
    consistency: { kind: "full" },
  });
  if (!allowed.isOk) return allowed;
  return ok({ count: allowed.value.filter(Boolean).length, after: people.value.after });
}
