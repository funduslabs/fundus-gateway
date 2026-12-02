/** What `startGateway` needs to start a gateway process. */
export interface GatewayProcessInput {
  /** Port on 127.0.0.1. */
  readonly port: number;
  /** Its `fundus.config.yaml`. */
  readonly configFile: string;
  /** Folder of the run's files (log file). */
  readonly runDirectory: string;
  /** Folder where the process writes V8 coverage. */
  readonly v8CoverageDirectory: string;
  /** Name of the process and its log file; `service` when absent. */
  readonly name?: string;
}
