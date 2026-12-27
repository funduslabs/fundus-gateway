import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `503` `database_unavailable`: no connection of the pool became free within `database.connectionTimeout`.
 *
 * @param cause - The `QUEUE_TIMEOUT` of the driver, for the log.
 * @returns The request error.
 */
export function connectionTimedOut(cause: unknown): IRequestError {
  return {
    code: "database_unavailable",
    detail: "No database connection became free in time. Try again later.",
    cause,
  };
}
