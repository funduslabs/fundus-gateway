import { callerPlatformClientOf } from "../../../shared/clients/platform/callerPlatformClientOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * The display name of a user as the platform shows it to the caller, read
 * with the caller's forwarded product JWT, so the platform's own access
 * rules apply; `null` when the platform does not show the
 * user to them or cannot be reached. The user id goes into the query
 * (`filter[id]`), not the path, so the platform's access log, which records
 * paths, does not pair the requester with the person. Neither
 * the name nor the failure is logged with the user id.
 */
export async function displayNameOf(context: RequestContext, userId: string): Promise<string | null> {
  try {
    const page = valueOf(
      await callerPlatformClientOf(context).users.page({ filter: { id: [userId] }, pageSize: 1 }),
    );
    const [user] = page.items;
    return user?.id === userId ? (user.displayName ?? null) : null;
  } catch {
    context.logger.warn("display name of a re-identified person not readable");
    return null;
  }
}
