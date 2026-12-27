import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IEraState } from "../interfaces/IEraState.ts";
import type { IExchangeWithServerArgs } from "../interfaces/IExchangeWithServerArgs.ts";
import type { IServerExchange } from "../interfaces/IServerExchange.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { createLegacySessions } from "./createLegacySessions.ts";
import { exchangeWithServer } from "./exchangeWithServer.ts";
import { marksLegacyServer } from "./marksLegacyServer.ts";
import { rememberBounded } from "./rememberBounded.ts";

/** Most server URLs whose era is kept; the least recently learnt is forgotten first. */
const MAX_ERAS = 10_000;

/** The error of a modern server for a protocol version it does not speak, such as a legacy one. */
const UNSUPPORTED_PROTOCOL_VERSION = -32022;

/**
 * The outcome in a new legacy session, or `undefined` when the server opens none and the first answer stands.
 *
 * @param state - The sessions and the known eras.
 * @param args - The request.
 * @returns The outcome in the session, a version the gateway does not speak, or `undefined`.
 */
async function fallBack(
  state: IEraState,
  args: IExchangeWithServerArgs,
): Promise<IResult<IUpstreamOutcome, IUpstreamError> | undefined> {
  const session = await state.sessions.open(args);
  if (!session.isOk) return session.error.code === "upstream_protocol_error" ? session : undefined;
  rememberBounded(state.eras, [args.server.url, "legacy"], MAX_ERAS);
  return await state.sessions.exchange(args, session.value);
}

/**
 * Sends the request as MCP 2026-07-28; a server that answers as a legacy server gets a session.
 *
 * @param state - The sessions and the known eras.
 * @param args - The request.
 * @returns The outcome, or the upstream error of why there is none.
 */
async function viaModern(
  state: IEraState,
  args: IExchangeWithServerArgs,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  const answered = await exchangeWithServer(args);
  // Also when the URL is known as modern: the server behind it may have changed.
  if (marksLegacyServer(answered)) {
    const fallen = await fallBack(state, args);
    if (fallen !== undefined) return fallen;
  }
  if (!answered.isOk) return answered;
  const { status, outcome } = answered.value;
  if (status >= 200 && status <= 299) rememberBounded(state.eras, [args.server.url, "modern"], MAX_ERAS);
  return ok(outcome);
}

/**
 * Sends the request in the server's legacy session.
 *
 * @param state - The sessions and the known eras.
 * @param args - The request.
 * @returns The outcome, or `undefined` when the server opens no session or refuses its version with `-32022`.
 */
async function viaLegacy(
  state: IEraState,
  args: IExchangeWithServerArgs,
): Promise<IResult<IUpstreamOutcome, IUpstreamError> | undefined> {
  const session = await state.sessions.open(args);
  if (!session.isOk) return undefined;
  const answered = await state.sessions.exchange(args, session.value);
  return answered.isOk && answered.value.error?.code === UNSUPPORTED_PROTOCOL_VERSION ? undefined : answered;
}

/**
 * Sends each request in the era its server speaks, as the backward
 * compatibility rules of Streamable HTTP 2026-07-28 say: as MCP 2026-07-28,
 * or in a legacy session (`createLegacySessions`) to a server known to
 * speak a legacy version. A server that answers as a legacy server
 * (`marksLegacyServer`) is asked to `initialize`, also when its URL was
 * known as modern, since the server behind a URL can change; when it opens
 * a session, it is known as legacy and the request is sent again in the
 * session. Otherwise the first answer stands, unless the server answered
 * `initialize` with a version the gateway does not speak. The era is a
 * property of the server, so it is kept per URL, not per tenant. A server
 * known as legacy that no longer opens a session, or refuses its version
 * with `-32022`, is asked as MCP 2026-07-28 again in the same request.
 *
 * @returns The exchange of the upstream client.
 */
export function createEraRouter(): IServerExchange {
  const state: IEraState = { sessions: createLegacySessions(), eras: new Map() };
  return async (args) => {
    if (state.eras.get(args.server.url) !== "legacy") return await viaModern(state, args);
    const answered = await viaLegacy(state, args);
    if (answered !== undefined) return answered;
    // The server opens no session or refuses its version: it may speak MCP 2026-07-28 by now.
    state.eras.delete(args.server.url);
    return await viaModern(state, args);
  };
}
