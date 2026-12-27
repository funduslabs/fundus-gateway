import { rejectedValueOf } from "./rejectedValueOf.ts";
import { err, type IError, type IResult, type ILogger, ok } from "@fundusstack/platform-sdk/core";
import { createMtlsFetch, type IMtlsFetch, loadTlsIdentity } from "@fundusstack/server-sdk/mtls";
import type { IFetchFunction } from "@fundusstack/platform-sdk";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { IPlatformConnection } from "../interfaces/IPlatformConnection.ts";

/** How long one read of the JWKS may take. */
const JWKS_TIMEOUT_MS = 5000;

/**
 * The `fetch` that sends every request to the internal origin over mutual
 * TLS, keeping its path and query, never following a redirect.
 *
 * @param mtls - The client of the mutual TLS identity.
 * @param internalOrigin - The origin of `platform.internalUrl`.
 * @returns The fetch function.
 */
function internalFetchOf(mtls: IMtlsFetch, internalOrigin: string): IFetchFunction {
  return async (request) => {
    const target = new URL(request.url);
    const body = request.body === null ? undefined : new Uint8Array(await request.arrayBuffer());
    return mtls.fetch(new URL(`${target.pathname}${target.search}`, internalOrigin), {
      method: request.method,
      headers: request.headers,
      redirect: "manual",
      signal: request.signal,
      ...(body === undefined ? {} : { body }),
    });
  };
}

/**
 * The `fetchJson` of the platform JWT verifier of `@fundusstack/server-sdk/http`,
 * which rejects on a failure: one read of a JSON document within `JWKS_TIMEOUT_MS`.
 *
 * @param fetch - The fetch function to the platform.
 * @returns The fetchJson function.
 */
function fetchJsonOf(fetch: IFetchFunction): (url: URL) => Promise<unknown> {
  return async (url) => {
    const response = await fetch(new Request(url, { signal: AbortSignal.timeout(JWKS_TIMEOUT_MS) }));
    if (!response.ok) {
      return rejectedValueOf(
        err({
          code: "internal",
          detail: "The request could not be completed.",
          cause: new Error(`The platform answered ${response.status} for ${url.pathname}.`),
        }),
      );
    }
    return response.json();
  };
}

/**
 * How the gateway reaches the platform. Without `platform.internalUrl` it
 * calls the platform at `platform.url` (else `baseUrl`) with the global
 * `fetch`, as the platform's public address of the tenant. With it every
 * call goes to the internal address over mutual TLS, with the certificate
 * of `http.tls` as client certificate: the SDK's clients and credentials
 * take `internalUrl` themselves, and the `fetch` sends every request to the
 * internal origin, keeping its path and query, for the callers that take
 * only a `fetch` (the outbox targets, the confirmation of deletions) and
 * name the tenant's public address. The platform takes the tenant from the
 * JWT there. Tenants are below `baseUrl` and, with `platform.demos.baseUrl`,
 * below the domain of the demos. Fails when the TLS files cannot be read.
 *
 * @param config - The gateway's configuration.
 * @param logger - Reports TLS files that cannot be read again after a change.
 * @returns The connection.
 */
export function createPlatformConnection(
  config: IGatewayConfig,
  logger: ILogger,
): IResult<IPlatformConnection, IError<"invalid_config">> {
  const { baseUrl, url: platformUrl = baseUrl, demos, internalUrl } = config.platform;
  const addresses = { platformUrl, ...(demos === undefined ? {} : { demoPlatformUrl: demos.baseUrl }) };
  if (internalUrl === undefined || config.http.tls === undefined) {
    return ok({ ...addresses, jwksUrl: platformUrl, close: async () => undefined });
  }
  const identity = loadTlsIdentity({
    files: config.http.tls,
    onReloadFailure: (error) => logger.warn("tls files cannot be read again", { code: error.code }),
  });
  if (!identity.isOk) {
    return err({
      code: "invalid_config",
      detail: `http.tls: ${identity.error.detail}`,
      cause: identity.error.cause,
    });
  }
  const mtls = createMtlsFetch(identity.value);
  if (mtls === undefined)
    return err({ code: "invalid_config", detail: "http.tls: the files hold no client identity." });
  const internalOrigin = new URL(internalUrl).origin;
  const fetch = internalFetchOf(mtls, internalOrigin);
  return ok({
    ...addresses,
    internalUrl,
    fetch,
    jwksUrl: internalOrigin,
    fetchJson: fetchJsonOf(fetch),
    close: () => mtls.close(),
  });
}
