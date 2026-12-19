import type { IMcpOutcome } from "./IMcpOutcome.ts";
import type { IMcpStream } from "../../../interfaces/IMcpStream.ts";

/**
 * The part of a request that runs while its answer streams to the client:
 * the endpoint has sent the response headers already, so the platform
 * proxy's header timeout does not cut it short, and keeps the stream alive
 * until the outcome is known.
 */
export interface IMcpForward {
  (stream: IMcpStream): Promise<IMcpOutcome>;
}
