import { err, type IError, type IResult, type Logger, ok } from "@fundusstack/core";
import { createMtlsFetch, loadTlsIdentity } from "@fundusstack/mtls";
import type { ServiceCredentials } from "@fundusstack/platform-sdk";
import { createWayOutFetch, type IWayOutTransportInit, WAY_OUT_AUDIENCE } from "@fundusstack/server";
import type { GatewayConfig } from "../../../config/interfaces/GatewayConfig.ts";
import { rejectedValueOf } from "../../results/rejectedValueOf.ts";
import { requestErrorOfStack } from "../../results/requestErrorOfStack.ts";
import type { WayOut } from "./interfaces/WayOut.ts";

/**
 * The way out of `wayOut.url`. Every call authenticates with the gateway's
 * own JWT for the tenant of the call (`client_credentials` with `audience`
 * `gateway`), so the way out presents that tenant's client certificate. An
 * `https` way out is called over mutual TLS with the certificate of
 * `http.tls`, an `http` one with the global `fetch`. Answers keep `fetch`'s
 * semantics: the body is decoded, and no redirect is followed. Fails when
 * the TLS files cannot be read.
 *
 * @param input - The configuration, the gateway's credentials and the logger.
 * @returns The way out.
 */
export function createWayOut(input: {
  readonly config: GatewayConfig;
  readonly serviceCredentials: Pick<ServiceCredentials, "forTenant">;
  readonly logger: Logger;
}): IResult<WayOut, IError<"invalid_config">> {
  const { config, serviceCredentials, logger } = input;
  const transport = transportOf(config, logger);
  if (!transport.isOk) return transport;
  const { fetch, close } = transport.value;
  return ok({
    fetchFor: (tenantId) =>
      createWayOutFetch({
        wayOutUrl: config.wayOut.url,
        // Cached by the credentials until shortly before it expires.
        token: async () => {
          const credential = await serviceCredentials
            .forTenant(tenantId, { audience: WAY_OUT_AUDIENCE })
            .credential();
          return rejectedValueOf(credential.isOk ? credential : err(requestErrorOfStack(credential.error)))
            .token;
        },
        ...(fetch === undefined ? {} : { fetch }),
      }),
    close,
  });
}

/** The `fetch` to the way out: over mutual TLS for `https`, the global one for `http`. */
function transportOf(
  config: GatewayConfig,
  logger: Logger,
): IResult<
  {
    readonly fetch?: (url: string, init: IWayOutTransportInit) => Promise<Response>;
    readonly close: () => Promise<void>;
  },
  IError<"invalid_config">
> {
  if (new URL(config.wayOut.url).protocol !== "https:" || config.http.tls === undefined) {
    return ok({ close: async () => undefined });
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
  if (mtls === undefined) {
    return err({ code: "invalid_config", detail: "http.tls: the files hold no client identity." });
  }
  return ok({ fetch: (url, init) => mtls.fetch(url, init), close: () => mtls.close() });
}
