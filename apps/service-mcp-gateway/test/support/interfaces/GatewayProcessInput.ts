import type { StartedNetwork } from "testcontainers";

/** What `startGateway` needs to start a gateway container. */
export interface GatewayProcessInput {
  /** Its `fundus.config.yaml`. */
  readonly configFile: string;
  /** Folder of the run's files (log file). */
  readonly runDirectory: string;
  /** Name of the gateway and its log file; `service` when absent. */
  readonly name?: string;
  /** Whether it serves HTTPS (`http.tls`), so its liveness is probed over HTTPS. */
  readonly isTls?: boolean;
  /** A network of the run it joins under a name of its own besides the default one, e.g. the real platform's. */
  readonly network?: { readonly network: StartedNetwork; readonly alias: string };
}
