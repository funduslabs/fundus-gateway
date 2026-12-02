import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";

/**
 * The hosts of the installation upstream requests must never reach
 * (ADR 0002 §6.4): PostgreSQL, Valkey, the platform where the gateway
 * reaches its API, and `upstream.protectedHosts`. For PostgreSQL these are
 * the hosts the driver connects to: the URL's hosts, its `host` parameters,
 * or `PGHOST` when the URL names none. Unix sockets have no host.
 */
export function protectedHostsOf(config: GatewayConfig): string[] {
  const database = [...authorityHostsOf(config.database.url), ...queryHostsOf(config.database.url)];
  const hosts = [
    ...(database.length > 0 ? database : splitHosts(process.env["PGHOST"] ?? "")),
    ...authorityHostsOf(config.valkey.url),
    ...authorityHostsOf(config.platform.url ?? config.platform.baseUrl),
    ...config.upstream.protectedHosts,
  ];
  return [...new Set(hosts)];
}

/** The hosts of a URL's authority; several for a PostgreSQL URL listing more than one. */
function authorityHostsOf(url: string): string[] {
  return splitHosts(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#]*)/iu.exec(url)?.[1] ?? "");
}

/** The hosts of the `host` query parameters of a connection URL. */
function queryHostsOf(url: string): string[] {
  const query = /\?([^#]*)/u.exec(url)?.[1] ?? "";
  return new URLSearchParams(query).getAll("host").flatMap((value) => splitHosts(value));
}

/** Host names of a comma-separated list of `host[:port]`, without Unix socket paths. */
function splitHosts(list: string): string[] {
  return list
    .split(",")
    .map((entry) =>
      entry
        .trim()
        .replace(/^\[([^\]]*)\](?::\d*)?$/u, "$1")
        .replace(/^([^:]*)(?::\d*)?$/u, "$1"),
    )
    .filter((host) => host !== "" && !host.startsWith("/"));
}
