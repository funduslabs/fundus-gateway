import type { IVersionedServer } from "@fundusstack/mcp-gateway-sdk";

/** The server whose observe mode the switch shows. */
export interface IObserveModeSwitchProps {
  /** The server, at the version the switch shows; a switch sends this version's `ETag`. */
  readonly server: IVersionedServer;
}
