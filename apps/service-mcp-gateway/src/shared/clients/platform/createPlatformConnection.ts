import { rejectedValueOf } from "../../results/rejectedValueOf.ts";
import { err, type IError, type IResult, type Logger, ok } from "@fundusstack/core";
import { createMtlsFetch, loadTlsIdentity } from "@fundusstack/mtls";
import type { FetchFunction } from "@fundusstack/platform-sdk";
import type { GatewayConfig } from "../../../config/interfaces/GatewayConfig.ts";
import type { PlatformConnection } from "./interfaces/PlatformConnection.ts";

/** How long one read of the JWKS may take. */
const JWKS_TIMEOUT_MS = 5000;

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
 * JWT there. Fails when the TLS files cannot be read.
 *
 * @param config - The gateway's configuration.
 * @param logger - Reports TLS files that cannot be read again after a change.
 * @returns The connection.
 */
export function createPlatformConnection(
  config: GatewayConfig,
  logger: Logger,
): IResult<PlatformConnection, IError<"invalid_config">> {
  const platformUrl = config.platform.url ?? config.platform.baseUrl;
  const { internalUrl } = config.platform;
  if (internalUrl === undefined || config.http.tls === undefined) {
    return ok({ platformUrl, jwksUrl: platformUrl, close: async () => undefined });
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
  const fetch: FetchFunction = async (request) => {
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
  const fetchJson = async (url: URL): Promise<unknown> => {
    const response = await fetch(new Request(url, { signal: AbortSignal.timeout(JWKS_TIMEOUT_MS) }));
    // The platform JWT verifier of `@fundusstack/server` takes a `fetchJson` that rejects on a failure.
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
  return ok({
    platformUrl,
    internalUrl,
    fetch,
    jwksUrl: internalOrigin,
    fetchJson,
    close: () => mtls.close(),
  });
}
