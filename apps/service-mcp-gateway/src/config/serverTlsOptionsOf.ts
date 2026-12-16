import { createLogger } from "@fundusstack/core";
import { createMtlsServerOptions, loadTlsIdentity, type IMtlsServerOptions } from "@fundusstack/mtls";
import packageJson from "../../package.json" with { type: "json" };
import type { GatewayConfig } from "./interfaces/GatewayConfig.ts";

/**
 * The options of the HTTPS server for `http.tls`, or `undefined` without
 * it (plain HTTP). The server asks every client for a certificate of the
 * internal authority and uses renewed files without a restart. The
 * handshake does not refuse a client without one, so that the kubelet can
 * still probe the health checks; `peerCertificateMiddleware` refuses every
 * other request of such a client. Fails when the files cannot be read: a
 * gateway configured for TLS never serves plain HTTP.
 */
export function serverTlsOptionsOf(config: GatewayConfig): IMtlsServerOptions | undefined {
  if (config.http.tls === undefined) return undefined;
  const logger = createLogger({
    level: config.logLevel,
    service: { name: "service-mcp-gateway", version: packageJson.version },
  });
  const identity = loadTlsIdentity({
    files: config.http.tls,
    onReloadFailure: (error) => logger.warn("tls files cannot be read again", { code: error.code }),
  });
  if (!identity.isOk) throw new Error(`http.tls: ${identity.error.detail}`, { cause: identity.error.cause });
  const options = createMtlsServerOptions({ identity: identity.value, shouldRejectInHandshake: false });
  if (options === undefined) throw new Error("http.tls: the files hold no server identity.");
  return options;
}
