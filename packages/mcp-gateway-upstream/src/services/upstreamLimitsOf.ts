import type { IResult } from "@fundusstack/platform-sdk/core";
import type { ICreateUpstreamClientArgs } from "../interfaces/ICreateUpstreamClientArgs.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamLimits } from "../interfaces/IUpstreamLimits.ts";
import type { IUpstreamServer } from "../interfaces/IUpstreamServer.ts";
import { checkLimits } from "./checkLimits.ts";

/**
 * The limits of a request to a server: its own, else the defaults, never above the maxima.
 *
 * @param server - The server, with its own limits if it has any.
 * @param client - The default and maximum limits of the client.
 * @returns The limits, or `internal` for limits that are not positive or that a timer cannot hold.
 */
export function upstreamLimitsOf(
  server: IUpstreamServer,
  client: Pick<ICreateUpstreamClientArgs, "defaults" | "maxima">,
): IResult<IUpstreamLimits, IUpstreamError> {
  const limits = {
    timeoutMs: Math.min(server.limits?.timeoutMs ?? client.defaults.timeoutMs, client.maxima.timeoutMs),
    maxResponseBytes: Math.min(
      server.limits?.maxResponseBytes ?? client.defaults.maxResponseBytes,
      client.maxima.maxResponseBytes,
    ),
  };
  return checkLimits(limits);
}
