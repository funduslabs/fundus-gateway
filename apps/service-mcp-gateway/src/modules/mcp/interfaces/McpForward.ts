import type { McpOutcome } from "./McpOutcome.ts";
import type { McpStream } from "../../../interfaces/McpStream.ts";

/**
 * The part of a request that runs while its answer streams to the client:
 * the endpoint has sent the response headers already, so the platform
 * proxy's header timeout does not cut it short, and keeps the stream alive
 * until the outcome is known.
 */
export type McpForward = (stream: McpStream) => Promise<McpOutcome>;
