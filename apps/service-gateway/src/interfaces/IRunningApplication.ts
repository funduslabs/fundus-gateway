/**
 * What runs beside the HTTP server: the start steps and the workers.
 */
export interface IRunningApplication {
  /** Stops the start steps and workers and closes the connections. */
  readonly stop: () => Promise<void>;
}
