import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";

/**
 * The hosts of the installation upstream requests must never reach
 * (ADR 0002 §6.4): PostgreSQL, Valkey, the platform where the gateway
 * reaches its API, and `upstream.protectedHosts`. A connection over a Unix
 * socket has no host.
 */
export function protectedHostsOf(config: GatewayConfig): string[] {
  const urls = [config.database.url, config.valkey.url, config.platform.url ?? config.platform.baseUrl];
  const hosts = urls.flatMap((url) => hostsOf(url));
  return [...new Set([...hosts, ...config.upstream.protectedHosts])];
}

/** The host names of a connection URL; several for a PostgreSQL URL listing more than one host. */
function hostsOf(url: string): string[] {
  const authority = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#]*)/iu.exec(url)?.[1] ?? "";
  return authority
    .split(",")
    .map((entry) => entry.replace(/^\[([^\]]*)\](?::\d*)?$/u, "$1").replace(/^([^:]*)(?::\d*)?$/u, "$1"))
    .filter((host) => host !== "");
}
