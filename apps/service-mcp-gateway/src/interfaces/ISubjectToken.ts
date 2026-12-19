/** A received JWT that later requests of the same caller are exchanged with. */
export interface ISubjectToken {
  /** The received JWT itself. */
  readonly token: string;
  /** When it expires, in milliseconds since the epoch; `0` when it names no `exp`. */
  readonly expiresAt: number;
}
