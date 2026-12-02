import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { repeatsCredential } from "../../../shared/secrets/credentialEchoes.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";

/**
 * The outcome of a call whose upstream answer repeats the server's shared
 * credential (ADR 0019 §8): withheld, so a caller with access to the tool
 * never sees the target system's secret, with a generic `-31005`.
 */
export function withoutEchoedCredential(
  outcome: McpOutcome,
  echoes: readonly string[],
  exposedName: string,
): McpOutcome {
  if (!repeatsCredential(outcome, echoes)) return outcome;
  return {
    error: {
      code: mcpErrorCodes.upstreamUnavailable,
      message: `The target system's answer to ${exposedName} repeated its credential and was withheld; ask an administrator.`,
      data: { reason: "credential_echoed" },
    },
  };
}
