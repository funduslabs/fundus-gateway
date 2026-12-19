import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
import type { ISubject } from "../../../interfaces/ISubject.ts";

/** What the grant dialog asks for: who, on which server or tool, and which access. */
export interface IGrantRequestOfArgs {
  /** The server. */
  readonly serverId: string;
  /** Who receives the access. */
  readonly subject: ISubject;
  /** Whether a team grant reaches the members of its subteams too. */
  readonly shouldIncludeSubteams: boolean;
  /** The tool's id, or `WHOLE_SERVER`. */
  readonly on: string;
  /** What a grant on the whole server gives. */
  readonly access: IPermission["access"];
}
