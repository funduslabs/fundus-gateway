import type { ReactNode } from "react";

/** The kind of target, the chosen one, and its error. */
export interface ITargetChoiceProps {
  /** Whether servers or tools are offered. */
  readonly scope: "server" | "tool";
  /** The id of the chosen server or tool, `""` for none. */
  readonly value: string;
  /** Called with the id of the chosen server or tool. */
  readonly onChange: (id: string) => void;
  /** Shown when the form was submitted without a target. */
  readonly error: ReactNode;
}
