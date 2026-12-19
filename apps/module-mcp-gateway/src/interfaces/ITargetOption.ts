import type { ReactNode } from "react";

/** A server or tool to choose. */
export interface ITargetOption {
  /** The id of the server or tool, the value of its radio button. */
  readonly id: string;
  /** The name of a server, the exposed name of a tool. */
  readonly label: ReactNode;
  /** The prefix of a server, the server of a tool. */
  readonly description: ReactNode;
}
