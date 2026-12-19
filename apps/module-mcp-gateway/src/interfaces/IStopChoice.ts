import type { IStopTarget } from "./IStopTarget.ts";
import type { ISubject } from "./ISubject.ts";

/** What the global "stop" entry has chosen: the kind of target, and the server, tool or person. */
export interface IStopChoice {
  /** The kind of target. */
  readonly scope: IStopTarget["scope"];
  /** The id of the chosen server or tool, `""` for none. */
  readonly chosen: string;
  /** The chosen person. */
  readonly person: ISubject | undefined;
  /** Chooses a server or tool. */
  readonly setChosen: (id: string) => void;
  /** Chooses a person. */
  readonly setPerson: (person: ISubject | undefined) => void;
  /** Changes the kind of target and drops what was chosen. */
  readonly changeScope: (scope: IStopTarget["scope"]) => void;
}
