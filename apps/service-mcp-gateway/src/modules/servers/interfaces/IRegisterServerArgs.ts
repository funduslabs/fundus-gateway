import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerRegistration } from "./IServerRegistration.ts";

/** What `registerServer` needs. */
export interface IRegisterServerArgs {
  /** The new server's ID. */
  readonly serverId: string;
  /** The registration's attributes, credential mode, OAuth and template. */
  readonly registration: IServerRegistration;
  /** What the tool discovery found. */
  readonly discovery: IDiscovery;
  /** Whether the registering principal approves the server on registration. */
  readonly canApprove: boolean;
}
