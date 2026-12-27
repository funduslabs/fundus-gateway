import type { IPostgresEndpoint, IValkeyEndpoint } from "@fundusstack/testing-sdk/environment";
import { containerTargetOf } from "./hostPorts.ts";

/**
 * A data store's endpoint as a gateway container reaches it: straight at its
 * container's address on the Docker network (`exposeContainerPort`), so the
 * gateway's queries take no detour through its loopback forwarder.
 */
export function postgresInDockerNetwork(endpoint: IPostgresEndpoint): IPostgresEndpoint {
  const target = containerTargetOf(endpoint.port);
  return target === undefined ? endpoint : { ...endpoint, host: target.host, port: target.port };
}

/** Valkey's endpoint as a gateway container reaches it, as `postgresInDockerNetwork`. */
export function valkeyInDockerNetwork(endpoint: IValkeyEndpoint): IValkeyEndpoint {
  const url = new URL(endpoint.url);
  const target = containerTargetOf(Number(url.port));
  if (target === undefined) return endpoint;
  url.hostname = target.host;
  url.port = String(target.port);
  return { url: url.toString().replace(/\/$/u, "") };
}
