import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";

/**
 * The hosts of the installation upstream requests must never reach
 * (ADR 0002 §6.4): the hosts the PostgreSQL (the gateway's database and
 * the erasure journal's) and Valkey drivers actually
 * connect to (their parsed options, so `host` parameters and `PGHOST`
 * count), the platform where the gateway reaches its API, and
 * `upstream.protectedHosts`. A Unix socket has no host.
 */
export function protectedHostsOf(
  context: Pick<ApplicationContext, "config" | "database" | "valkey" | "erasureJournalDatabase">,
): string[] {
  const { options: database } = context.database.$client;
  const { options: journal } = context.erasureJournalDatabase;
  const { options: valkey } = context.valkey;
  const platform = new URL(context.config.platform.url ?? context.config.platform.baseUrl).hostname;
  const hosts = [
    ...(database.path === false || database.path === undefined ? database.host : []),
    ...(journal.path === false || journal.path === undefined ? journal.host : []),
    ...(valkey.path === undefined && valkey.host !== undefined ? [valkey.host] : []),
    platform,
    ...context.config.upstream.protectedHosts,
  ];
  return [...new Set(hosts.map((host) => host.replace(/^\[(.*)\]$/u, "$1")).filter((host) => host !== ""))];
}
