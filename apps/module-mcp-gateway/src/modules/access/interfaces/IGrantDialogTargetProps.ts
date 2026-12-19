import type { ITool } from "@fundusstack/mcp-gateway-sdk";
import type { IGrantDialog } from "./IGrantDialog.ts";

/** The state of the grant dialog and the tools it can grant. */
export interface IGrantDialogTargetProps {
  /** The state of the dialog, from `useGrantDialog`. */
  readonly dialog: IGrantDialog;
  /** The server's approved tools. */
  readonly approved: readonly ITool[];
}
