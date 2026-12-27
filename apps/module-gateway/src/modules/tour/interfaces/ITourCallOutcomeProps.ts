import type { ITourCall } from "@fundusstack/gateway-sdk/contracts";
import type { IToolAnswer } from "./IToolAnswer.ts";

/** Props of `TourCallOutcome`. */
export interface ITourCallOutcomeProps {
  /** How the person made their own call so far. */
  readonly made: ITourCall;
  /** Whether the tour can notice the call of a client, which needs the audit log. */
  readonly canNotice: boolean;
  /** What came of the last call from the browser, undefined before it ended. */
  readonly answer: IToolAnswer | undefined;
}
