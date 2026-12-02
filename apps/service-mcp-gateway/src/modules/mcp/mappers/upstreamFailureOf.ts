import { isFundusError } from "@funduslabs/core";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { upstreamErrorCodes } from "@funduslabs/mcp-gateway-upstream";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";

/**
 * The JSON-RPC error of a call whose upstream request failed (ADR 0002
 * §9), with the upstream client's code as `data.reason`: an answer above
 * the size limit is `-31006`, a target system that rejects the credential
 * `-31004`, and everything else, a timeout included, `-31005`, a target
 * system that did not answer. The messages say what to do next and never
 * repeat what the upstream server sent. Anything but an upstream error is
 * rethrown.
 */
export function upstreamFailureOf(error: unknown, exposedName: string): JsonRpcErrorObject {
  if (!isFundusError(error) || !error.code.startsWith("upstream_")) throw error;
  const reason = error.code;
  if (reason === upstreamErrorCodes.responseTooLarge) {
    return {
      code: mcpErrorCodes.responseTooLarge,
      message: `The answer of the tool ${exposedName} exceeded the size limit of ${String(error.details?.["maxResponseBytes"])} bytes; narrow the request.`,
      data: { reason },
    };
  }
  if (reason === upstreamErrorCodes.unauthorized) {
    return {
      code: mcpErrorCodes.connectionMissing,
      message: `The target system of the tool ${exposedName} did not accept the gateway's credential; ask an administrator to check the server's connection.`,
      data: { reason },
    };
  }
  if (reason === upstreamErrorCodes.timedOut) {
    return {
      code: mcpErrorCodes.upstreamUnavailable,
      message: `The target system of the tool ${exposedName} did not answer within ${String(error.details?.["timeoutMs"])} ms; try again later.`,
      data: { reason },
    };
  }
  return {
    code: mcpErrorCodes.upstreamUnavailable,
    message: `The target system of the tool ${exposedName} did not answer; try again later.`,
    data: { reason },
  };
}
