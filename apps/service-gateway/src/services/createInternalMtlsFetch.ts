import { err, type IError, type IResult, type ILogger, ok } from "@fundusstack/platform-sdk/core";
import { createMtlsFetch, type IMtlsFetch, loadTlsIdentity } from "@fundusstack/server-sdk/mtls";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";

/**
 * A `fetch` over mutual TLS that presents the gateway's certificate of
 * `http.tls` to a service of the installation at an `https` address. For an
 * `http` address, or without `http.tls`, there is none and the caller uses
 * the global `fetch`.
 *
 * @param input - The configuration, the address the fetch is for and the logger for TLS files that cannot be read again.
 * @returns The fetch, `undefined` when none is needed, or `invalid_config` when the TLS files cannot be read.
 */
export function createInternalMtlsFetch(input: {
  readonly config: IGatewayConfig;
  readonly address: string;
  readonly logger: ILogger;
}): IResult<IMtlsFetch | undefined, IError<"invalid_config">> {
  const { config, address, logger } = input;
  if (new URL(address).protocol !== "https:" || config.http.tls === undefined) return ok(undefined);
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
  return ok(mtls);
}
