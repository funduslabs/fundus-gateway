import type { IInstallationError } from "./interfaces/IInstallationError.ts";

/**
 * An `IInstallationError`.
 * @param detail - What happened.
 * @param cause - What caused it.
 * @returns The error.
 */
export function installationError(detail: string, cause?: unknown): IInstallationError {
  return cause === undefined ? { detail } : { detail, cause };
}
