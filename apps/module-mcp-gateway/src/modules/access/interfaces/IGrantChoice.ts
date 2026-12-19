import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
import type { IGranteeChoice } from "./IGranteeChoice.ts";

/** What the grant dialog has chosen: who, what on, which access, and whether it was submitted. */
export interface IGrantChoice extends IGranteeChoice {
  /** The tool's id, or `WHOLE_SERVER`. */
  readonly on: string;
  /** Changes what the grant is on. */
  readonly setOn: (on: string) => void;
  /** What a grant on the whole server gives. */
  readonly access: IPermission["access"];
  /** Changes what a grant on the whole server gives. */
  readonly setAccess: (access: IPermission["access"]) => void;
}
