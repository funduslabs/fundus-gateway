import { FundusError } from "@fundusstack/core";

/**
 * The error of a connection URL its driver cannot parse. It names the
 * configuration key only and carries no cause: the driver's own error
 * repeats the URL with its password.
 */
export function invalidConnectionUrl(key: string): FundusError {
  return new FundusError(
    "invalid_config",
    `Invalid configuration: ${key} cannot be parsed as a connection URL.`,
  );
}
