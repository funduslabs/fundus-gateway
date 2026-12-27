import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IUpstreamError } from "../../../interfaces/IUpstreamError.ts";
import type { IUpstreamErrorCode } from "../../../interfaces/IUpstreamErrorCode.ts";
import { UPSTREAM_ERROR_CODES } from "../../../constants/UPSTREAM_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * The JSON-RPC error of a call whose upstream request failed, with the upstream client's code as `data.reason`: an answer above
 * the size limit is `-31006`, a target system that rejects the credential
 * `-31004`, and everything else, a timeout included, `-31005`, a target
 * system that did not answer. The messages say what to do next and never
 * repeat what the upstream server sent. A request the client could not
 * build (`internal`) is a failure of the gateway, which the caller handles.
 *
 * @param error - The upstream client's error, with its code and details such as the size limit or timeout.
 * @param exposedName - The name the client called the tool by, used in the message.
 * @returns The JSON-RPC error `-31004`, `-31005` or `-31006`.
 */
export function upstreamFailureOf(
  error: IUpstreamError & { readonly code: IUpstreamErrorCode },
  exposedName: string,
): IJsonRpcErrorObject {
  const reason = error.code;
  if (reason === UPSTREAM_ERROR_CODES.responseTooLarge) {
    return {
      code: MCP_ERROR_CODES.responseTooLarge,
      message: `The answer of the tool ${exposedName} exceeded the size limit of ${String(error.details?.["maxResponseBytes"])} bytes; narrow the request.`,
      data: { reason },
    };
  }
  if (reason === UPSTREAM_ERROR_CODES.unauthorized) {
    return {
      code: MCP_ERROR_CODES.connectionMissing,
      message: `The target system of the tool ${exposedName} did not accept the gateway's credential; ask an administrator to check the server's connection.`,
      data: { reason },
    };
  }
  if (reason === UPSTREAM_ERROR_CODES.timedOut) {
    return {
      code: MCP_ERROR_CODES.upstreamUnavailable,
      message: `The target system of the tool ${exposedName} did not answer within ${String(error.details?.["timeoutMs"])} ms; try again later.`,
      data: { reason },
    };
  }
  return {
    code: MCP_ERROR_CODES.upstreamUnavailable,
    message: `The target system of the tool ${exposedName} did not answer; try again later.`,
    data: { reason },
  };
}
