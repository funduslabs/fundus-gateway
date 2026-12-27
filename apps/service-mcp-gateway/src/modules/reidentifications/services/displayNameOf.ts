import { attempt } from "@fundusstack/platform-sdk/core";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * The display name of a user as the platform shows it to the caller, read
 * with a JWT exchanged for the caller's, so the platform's own access
 * rules apply; `null` when the platform does not show the
 * user to them or cannot be reached. The user id goes into the query
 * (`filter[id]`), not the path, so the platform's access log, which records
 * paths, does not pair the requester with the person. Neither
 * the name nor the failure is logged with the user id.
 *
 * @param context - The request's context, whose caller's credentials are exchanged.
 * @param userId - The platform ID of the re-identified user.
 * @returns The user's display name, or null if the platform has none, hides the user or cannot be reached.
 */
export async function displayNameOf(context: IRequestContext, userId: string): Promise<string | null> {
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
