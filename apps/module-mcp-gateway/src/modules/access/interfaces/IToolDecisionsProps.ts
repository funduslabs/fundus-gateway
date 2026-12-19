import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import type { ISubject } from "../../../interfaces/ISubject.ts";

/** The person whose decisions are shown and the kill switches in effect. */
export interface IToolDecisionsProps {
  /** The user or service account. */
  readonly subject: ISubject;
  /** The kill switches in effect; `undefined` where they cannot be read. */
  readonly killSwitches: readonly IKillSwitch[] | undefined;
}
