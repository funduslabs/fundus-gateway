import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IToolCallDecision } from "./IToolCallDecision.ts";

/** The authorisation of a tool call: the decision the audit step records and, for a refused call, its error. */
export interface IToolCallAuthorization {
  /** The decision. */
  readonly decision: IToolCallDecision;
  /** The JSON-RPC error of a refused call. */
  readonly error?: IJsonRpcErrorObject;
}
