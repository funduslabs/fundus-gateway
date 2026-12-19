/** Why a step against the installation failed: what happened, for the person running the script. */
export interface IInstallationError {
  /** What happened. */
  readonly detail: string;
  /** What caused it, such as the error of a socket. */
  readonly cause?: unknown;
}
