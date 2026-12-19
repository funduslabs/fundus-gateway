import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";

/**
 * The platform's directory below `/api/platform/v1/organization`, searched by name or email.
 * @param state The fake gateway's state.
 * @param type The kind of entries: `users`, `teams` or `service-accounts`.
 * @param rest The path below the kind.
 * @param query The request's query.
 * @returns The answer.
 */
export function answerFakeDirectory(
  state: IFakeGatewayState,
  type: string,
  rest: string,
  query: URLSearchParams,
): Response {
  const entries = state.fixtures.directory.filter((entry) => entry.type === type);
  if (rest === "") {
    const search = query.get("filter[search]")?.toLowerCase();
    return fakeDocument({
      data: entries.filter(
        (entry) =>
          search === undefined ||
          ["displayName", "email", "name"].some((key) => {
            const value = entry.attributes[key];
            return (typeof value === "string" ? value : "").toLowerCase().includes(search);
          }),
      ),
      links: { next: null },
    });
  }
  const entry = entries.find((candidate) => `/${candidate.id}` === rest);
  return entry === undefined ? fakeFailure(404, "not_found") : fakeDocument({ data: entry });
}
