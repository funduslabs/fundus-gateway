/** What `toolAccessOf` knows of a tool before SpiceDB is asked. */
export interface IToolAccessFacts {
  /** The tool's ID. */
  readonly toolId: string;
  /** The tool's status; anything but `approved` awaits approval. */
  readonly status: string;
  /** Whether its server's definitions were checked within two intervals. */
  readonly isServing: boolean;
  /** Whether its server is in observe mode. */
  readonly isServerObserved: boolean;
  /** Whether a kill switch stops it. */
  readonly isStopped: boolean;
}
