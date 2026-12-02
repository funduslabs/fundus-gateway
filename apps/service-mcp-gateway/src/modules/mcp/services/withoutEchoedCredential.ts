import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";

/**
 * The secrets a call's credential headers carry, as they could come back
 * in an answer: each header value, the token of a `Bearer` value, and each
 * as it is written inside a JSON string.
 */
export function echoesOf(headers: Readonly<Record<string, string>>): string[] {
  const secrets = Object.values(headers).flatMap((value) =>
    value.startsWith("Bearer ") ? [value, value.slice("Bearer ".length)] : [value],
  );
  return [...new Set(secrets.flatMap((secret) => [secret, JSON.stringify(secret).slice(1, -1)]))];
}

/** Whether a value an upstream server sent repeats one of `echoes`. */
export function repeatsCredential(value: unknown, echoes: readonly string[]): boolean {
  if (echoes.length === 0) return false;
  const text = JSON.stringify(value) ?? "";
  return echoes.some((echo) => echo !== "" && text.includes(echo));
}

/**
 * The outcome of a call whose upstream answer repeats the server's shared
 * credential (ADR 0018 §8): withheld, so a caller with access to the tool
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
