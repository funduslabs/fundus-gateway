import type { InstallationError } from "./interfaces/InstallationError.ts";

/**
 * An `InstallationError`.
 * @param detail - What happened.
 * @param cause - What caused it.
 * @returns The error.
 */
export function installationError(detail: string, cause?: unknown): InstallationError {
  return cause === undefined ? { detail } : { detail, cause };
}
