import { createHash } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IExchangeAnswer } from "../interfaces/IExchangeAnswer.ts";
import type { IExchangeWithServerArgs } from "../interfaces/IExchangeWithServerArgs.ts";
import type { ILegacySession } from "../interfaces/ILegacySession.ts";
import type { ILegacySessions } from "../interfaces/ILegacySessions.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { LEGACY_PROTOCOL_VERSIONS } from "../constants/LEGACY_PROTOCOL_VERSIONS.ts";
import { initializeResultSchema } from "../schemas/initializeResultSchema.ts";
import { exchangeWithServer } from "./exchangeWithServer.ts";
import { notifyServer } from "./notifyServer.ts";
import { rememberBounded } from "./rememberBounded.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/** Most sessions kept; the least recently used is forgotten first. */
const MAX_SESSIONS = 1_000;

/** Params of MCP 2026-07-28 that a legacy version does not know; `_meta` keeps only the progress token. */
const MODERN_PARAMS: ReadonlySet<string> = new Set(["_meta", "requestState", "inputResponses"]);

/**
 * The session a server opened with its answer to `initialize`.
 *
 * @param answer - The answer to `initialize`.
 * @returns The version the server chose and its session, or the upstream error of a refusal or a version the
 *   gateway does not speak.
 */
function sessionOf(answer: IExchangeAnswer): IResult<ILegacySession, IUpstreamError> {
  if (answer.outcome.error !== undefined) {
    // The upstream message is not kept: it may repeat a rejected credential.
    return err(
      upstreamError({
        code: "upstream_rpc_error",
        detail: "The upstream server refused to initialize.",
        details: { code: answer.outcome.error.code },
      }),
    );
  }
  const result = initializeResultSchema.safeParse(answer.outcome.result);
  const protocolVersion = LEGACY_PROTOCOL_VERSIONS.find(
    (version) => version === result.data?.protocolVersion,
  );
  if (protocolVersion === undefined) {
    return err(
      upstreamError({
        code: "upstream_protocol_error",
        detail: "The upstream server speaks no MCP version the gateway does.",
      }),
    );
  }
  return ok({ protocolVersion, ...(answer.sessionId === undefined ? {} : { sessionId: answer.sessionId }) });
}

/**
 * Opens a session: `initialize` offering the newest legacy version, then `notifications/initialized`.
 *
 * @param args - The request the session is opened for: its client, server and caller's context.
 * @returns The session, or the upstream error of why the server opened none.
 */
async function initialize(args: IExchangeWithServerArgs): Promise<IResult<ILegacySession, IUpstreamError>> {
  const { clientInfo } = args.client;
  const base = { client: args.client, closing: args.closing, server: args.server, options: args.options };
  const params = {
    protocolVersion: LEGACY_PROTOCOL_VERSIONS[0],
    capabilities: {},
    clientInfo: { name: clientInfo.name, version: clientInfo.version },
  };
  const answered = await exchangeWithServer({ ...base, method: "initialize", params }, {});
  if (!answered.isOk) return answered;
  const session = sessionOf(answered.value);
  if (!session.isOk) return session;
  const notified = await notifyServer(
    { ...base, method: "notifications/initialized", params: {} },
    session.value,
  );
  return notified.isOk ? session : notified;
}

/**
 * The key of a session: the tenant, the URL and a hash of the credential headers.
 *
 * @param args - The request.
 * @returns The key.
 */
function keyOf(args: IExchangeWithServerArgs): string {
  const headers = Object.entries(args.options.headers ?? {})
    .map(([name, value]) => [name.toLowerCase(), value])
    .toSorted(([a = ""], [b = ""]) => a.localeCompare(b));
  const credential = createHash("sha256").update(JSON.stringify(headers)).digest("base64url");
  return JSON.stringify([args.server.tenantId, args.server.url, credential]);
}

/**
 * The params without what only MCP 2026-07-28 knows; the progress token stays in `_meta`.
 *
 * @param params - The params as MCP 2026-07-28 sends them.
 * @returns The params of the legacy request.
 */
function legacyParamsOf(params: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const meta: unknown = params["_meta"];
  const progressToken =
    typeof meta === "object" && meta !== null ? Reflect.get(meta, "progressToken") : undefined;
  return {
    ...Object.fromEntries(Object.entries(params).filter(([name]) => !MODERN_PARAMS.has(name))),
    ...(progressToken === undefined ? {} : { _meta: { progressToken } }),
  };
}

/**
 * Whether the server forgot the session a request was sent in: a `404`, as an answer or as an HTTP error.
 *
 * @param answered - The answer to the request, or its upstream error.
 * @returns Whether the status is `404`.
 */
function isSessionGone(answered: IResult<IExchangeAnswer, IUpstreamError>): boolean {
  if (answered.isOk) return answered.value.status === 404;
  return answered.error.code === "upstream_http_error" && answered.error.details?.["status"] === 404;
}

/**
 * The outcome of an answer.
 *
 * @param answered - The answer to the request, or its upstream error.
 * @returns The `result` or JSON-RPC `error`, or the upstream error.
 */
function outcomeOf(
  answered: IResult<IExchangeAnswer, IUpstreamError>,
): IResult<IUpstreamOutcome, IUpstreamError> {
  return answered.isOk ? ok(answered.value.outcome) : answered;
}

/**
 * The sessions of the upstream client with legacy servers: `initialize`
 * offering the newest of `LEGACY_PROTOCOL_VERSIONS`, then
 * `notifications/initialized`, then every request with the negotiated
 * `MCP-Protocol-Version` and the server's `Mcp-Session-Id`. A session
 * belongs to one tenant, server and credential, so no tenant or person uses
 * another's, and concurrent requests share one `initialize`; at most 1,000
 * are kept. A `404` in a session means the server forgot it: it is opened
 * again and the request sent again, once.
 *
 * @returns The sessions.
 */
export function createLegacySessions(): ILegacySessions {
  const sessions = new Map<string, Promise<IResult<ILegacySession, IUpstreamError>>>();

  const open: ILegacySessions["open"] = async (args) => {
    const key = keyOf(args);
    const opening = sessions.get(key) ?? initialize(args);
    rememberBounded(sessions, [key, opening], MAX_SESSIONS);
    const session = await opening;
    // A failed `initialize` is not kept: the next request tries again.
    if (!session.isOk && sessions.get(key) === opening) sessions.delete(key);
    return session;
  };

  const forget = async (args: IExchangeWithServerArgs, session: ILegacySession): Promise<void> => {
    const key = keyOf(args);
    const current = sessions.get(key);
    const known = current === undefined ? undefined : await current;
    if (known?.isOk === true && known.value === session) sessions.delete(key);
  };

  return {
    open,
    async exchange(args, session) {
      const legacy = { ...args, params: legacyParamsOf(args.params) };
      const first = await exchangeWithServer(legacy, session);
      if (session.sessionId === undefined || !isSessionGone(first)) return outcomeOf(first);
      await forget(args, session);
      const reopened = await open(args);
      if (!reopened.isOk) return reopened;
      return outcomeOf(await exchangeWithServer(legacy, reopened.value));
    },
  };
}
