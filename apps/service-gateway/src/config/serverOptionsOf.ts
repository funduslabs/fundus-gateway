import { type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { loadGatewayConfig } from "./loadGatewayConfig.ts";
import { serverTlsOptionsOf } from "./serverTlsOptionsOf.ts";

/**
 * The options of Nitro's HTTP server (`nitro.config.ts` hands them over as
 * the options of its server entry): with `http.tls` the `node` options of
 * an HTTPS server that asks for a client certificate of the internal
 * authority, without it none, which is plain HTTP.
 *
 * @returns The options, or why the configuration or the TLS files are invalid.
 */
export function serverOptionsOf(): IResult<{ readonly node?: object }, IError<"invalid_config">> {
  const config = loadGatewayConfig();
  if (!config.isOk) return config;
  const tls = serverTlsOptionsOf(config.value);
  if (!tls.isOk) return tls;
  return ok(tls.value === undefined ? {} : { node: { ...tls.value, ca: [...tls.value.ca] } });
}
