import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { repeatsCredential } from "../../../services/repeatsCredential.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";

/**
 * The outcome of a call whose upstream answer repeats the server's shared
 * credential: withheld, so a caller with access to the tool
 * never sees the target system's secret, with a generic `-31005`.
 */
export function withoutEchoedCredential(
  outcome: IMcpOutcome,
  echoes: readonly string[],
  exposedName: string,
): IMcpOutcome {
  if (!repeatsCredential(outcome, echoes)) return outcome;
  return {
    error: {
      code: MCP_ERROR_CODES.upstreamUnavailable,
      message: `The target system's answer to ${exposedName} repeated its credential and was withheld; ask an administrator.`,
      data: { reason: "credential_echoed" },
    },
  };
}
