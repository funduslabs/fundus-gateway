import { createLogger, err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createMtlsServerOptions,
  loadTlsIdentity,
  type IMtlsServerSettings,
} from "@fundusstack/server-sdk/mtls";
import packageJson from "../../package.json" with { type: "json" };
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";

/**
 * The options of the HTTPS server for `http.tls`, or `undefined` without
 * it (plain HTTP). The server asks every client for a certificate of the
 * internal authority and uses renewed files without a restart. The
 * handshake does not refuse a client without one, so that the kubelet can
 * still probe the health checks; `peerCertificateMiddleware` refuses every
 * other request of such a client. Fails when the files cannot be read: a
 * gateway configured for TLS never serves plain HTTP.
 *
 * @param config - The gateway's configuration, whose `http.tls` names the certificate files.
 * @returns The server options, undefined without `http.tls`, or `invalid_config` when the files are unusable.
 */
export function serverTlsOptionsOf(
  config: IGatewayConfig,
): IResult<IMtlsServerSettings | undefined, IError<"invalid_config">> {
  if (config.http.tls === undefined) return ok(undefined);
  const logger = createLogger({
    level: config.logLevel,
    service: { name: "service-mcp-gateway", version: packageJson.version },
  });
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
  const options = createMtlsServerOptions({ identity: identity.value, shouldRejectInHandshake: false });
  if (options === undefined)
    return err({ code: "invalid_config", detail: "http.tls: the files hold no server identity." });
  return ok(options);
}
