import { attempt } from "@fundusstack/core";
import { callerPlatformClientOf } from "../../../shared/clients/platform/callerPlatformClientOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * The display name of a user as the platform shows it to the caller, read
 * with a JWT exchanged for the caller's, so the platform's own access
 * rules apply; `null` when the platform does not show the
 * user to them or cannot be reached. The user id goes into the query
 * (`filter[id]`), not the path, so the platform's access log, which records
 * paths, does not pair the requester with the person. Neither
 * the name nor the failure is logged with the user id.
 */
export async function displayNameOf(context: RequestContext, userId: string): Promise<string | null> {
  const read = await attempt(() =>
    callerPlatformClientOf(context).users.page({ filter: { id: [userId] }, pageSize: 1 }),
  );
  if (!read.isOk || !read.value.isOk) {
    context.logger.warn("display name of a re-identified person not readable");
    return null;
  }
  const [user] = read.value.value.items;
  return user?.id === userId ? (user.displayName ?? null) : null;
}
