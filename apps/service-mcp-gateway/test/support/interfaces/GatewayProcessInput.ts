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
}
