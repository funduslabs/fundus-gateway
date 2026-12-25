import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeGatewayApiPath as API } from "../constants/fakeGatewayApiPath.ts";
import { answerFakeApprovals } from "./answerFakeApprovals.ts";
import { answerFakeAuditRecords } from "./answerFakeAuditRecords.ts";
import { answerFakeCatalog } from "./answerFakeCatalog.ts";
import { answerFakeConnectionAuthorizations } from "./answerFakeConnectionAuthorizations.ts";
import { answerFakeConnections } from "./answerFakeConnections.ts";
import { fakeList } from "./fakeList.ts";
import { answerFakeDirectory } from "./answerFakeDirectory.ts";
import { answerFakeKillSwitches } from "./answerFakeKillSwitches.ts";
import { answerFakeMcp } from "./answerFakeMcp.ts";
import { answerFakeOverview } from "./answerFakeOverview.ts";
import { answerFakePermissions } from "./answerFakePermissions.ts";
import { answerFakeReidentifications } from "./answerFakeReidentifications.ts";
import { answerFakeServers } from "./answerFakeServers.ts";
import { answerFakeSettings } from "./answerFakeSettings.ts";
import { answerFakeTemplates } from "./answerFakeTemplates.ts";
import { answerFakeTour } from "./answerFakeTour.ts";
import { answerFakeVirtualServers } from "./answerFakeVirtualServers.ts";
import { answerFakeWouldBeDenials } from "./answerFakeWouldBeDenials.ts";
import { fakePermissionCheck } from "./fakePermissionCheck.ts";

/** The answers of a collection of the API; `undefined` for a request the fake does not answer. */
type CollectionAnswer = (
  state: IFakeGatewayState,
  request: Request,
  rest: string,
  query: URLSearchParams,
) => Response | Promise<Response> | undefined;

/** The answers of the collections below the API, by the collection's name. */
const collectionAnswers = new Map<string, CollectionAnswer>([
  ["servers", answerFakeServers],
  ["approvals", answerFakeApprovals],
  ["virtual-servers", answerFakeVirtualServers],
  ["permissions", answerFakePermissions],
  ["kill-switches", answerFakeKillSwitches],
  ["audit-records", answerFakeAuditRecords],
  ["reidentifications", answerFakeReidentifications],
  [
    "overview",
    (state, request, rest, query) =>
      request.method === "GET" ? answerFakeOverview(state, rest, query) : undefined,
  ],
  [
    "would-be-denials",
    (state, request, _rest, query) =>
      request.method === "GET" ? answerFakeWouldBeDenials(state, query) : undefined,
  ],
  [
    "tools",
    (state, request, rest, query) => {
      const check = /^\/([^/]+)\/permission-check$/u.exec(rest);
      return check !== null && request.method === "GET"
        ? fakePermissionCheck(state, check[1]!, query)
        : undefined;
    },
  ],
  [
    "catalog",
    (state, request, rest, query) =>
      rest.startsWith("/virtual-servers")
        ? answerFakeCatalog(state, request, rest.slice("/virtual-servers".length), query)
        : undefined,
  ],
  [
    "connection-authorizations",
    (state, request, rest) =>
      rest === "" && request.method === "POST"
        ? answerFakeConnectionAuthorizations(state, request)
        : undefined,
  ],
  ["connections", (state, request, rest) => answerFakeConnections(state, request, rest)],
  [
    "templates",
    (state, request, rest) => (request.method === "GET" ? answerFakeTemplates(state, rest) : undefined),
  ],
  ["me", (state, request, rest) => (rest === "/tour" ? answerFakeTour(state, request) : undefined)],
  ["mcp", (state, request) => (request.method === "POST" ? answerFakeMcp(state, request) : undefined)],
  ["settings", (state, request) => answerFakeSettings(state, request)],
  ["setting-changes", (state) => fakeList("setting-changes", state.settingChanges)],
  [
    "credential-modes",
    (state, request, rest) =>
      request.method === "GET" && rest === ""
        ? fakeList("credential-modes", state.fixtures.credentialModes)
        : undefined,
  ],
]);

/**
 * The fake gateway's answer to a request: of its API, or of the platform's directory.
 * @param state The fake gateway's state.
 * @param request The request.
 * @returns The answer, or `undefined` for a request the fake does not answer.
 */
export async function answerFakeGateway(
  state: IFakeGatewayState,
  request: Request,
): Promise<Response | undefined> {
  const { pathname, searchParams } = new URL(request.url);
  const [, collection, rest = ""] = new RegExp(`^${API}/([a-z-]+)(/.*)?$`, "u").exec(pathname) ?? [];
  const answer = collection === undefined ? undefined : collectionAnswers.get(collection);
  if (answer !== undefined) return answer(state, request, rest, searchParams);
  const [, directoryType, directoryRest = ""] =
    /^\/api\/platform\/v1\/organization\/(users|teams|service-accounts)(\/.*)?$/u.exec(pathname) ?? [];
  if (directoryType !== undefined && request.method === "GET")
    return answerFakeDirectory(state, directoryType, directoryRest, searchParams);
  return undefined;
}
