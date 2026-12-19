import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import {
  type IUpstreamError,
  type IUpstreamErrorCode,
  UPSTREAM_ERROR_CODES,
} from "@fundusstack/mcp-gateway-upstream";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/**
 * The JSON-RPC error of a call whose upstream request failed, with the upstream client's code as `data.reason`: an answer above
 * the size limit is `-31006`, a target system that rejects the credential
 * `-31004`, and everything else, a timeout included, `-31005`, a target
 * system that did not answer. The messages say what to do next and never
 * repeat what the upstream server sent. A request the client could not
 * build (`internal`) is a failure of the gateway, which the caller handles.
 */
export function upstreamFailureOf(
  error: IUpstreamError & { readonly code: IUpstreamErrorCode },
  exposedName: string,
): JsonRpcErrorObject {
  const reason = error.code;
  if (reason === UPSTREAM_ERROR_CODES.responseTooLarge) {
    return {
      code: mcpErrorCodes.responseTooLarge,
      message: `The answer of the tool ${exposedName} exceeded the size limit of ${String(error.details?.["maxResponseBytes"])} bytes; narrow the request.`,
      data: { reason },
    };
  }
  if (reason === UPSTREAM_ERROR_CODES.unauthorized) {
    return {
      code: mcpErrorCodes.connectionMissing,
      message: `The target system of the tool ${exposedName} did not accept the gateway's credential; ask an administrator to check the server's connection.`,
      data: { reason },
    };
  }
  if (reason === UPSTREAM_ERROR_CODES.timedOut) {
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
