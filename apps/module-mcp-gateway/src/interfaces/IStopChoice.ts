import type { StopTarget } from "./StopTarget.ts";
import type { Subject } from "./Subject.ts";

/** What the global "stop" entry has chosen: the kind of target, and the server, tool or person. */
export interface IStopChoice {
  /** The kind of target. */
  readonly scope: StopTarget["scope"];
  /** The id of the chosen server or tool, `""` for none. */
  readonly chosen: string;
  /** The chosen person. */
  readonly person: Subject | undefined;
  /** Chooses a server or tool. */
  readonly setChosen: (id: string) => void;
  /** Chooses a person. */
  readonly setPerson: (person: Subject | undefined) => void;
  /** Changes the kind of target and drops what was chosen. */
  readonly changeScope: (scope: StopTarget["scope"]) => void;
}
