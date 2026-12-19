/** What a decision of the gateway is explained with: the tone, the text's key in `pages.access.decision` and its values. */
export interface IAccessDecision {
  /** The tone the decision is shown in. */
  readonly tone: "success" | "warning" | "danger";
  /** The key of the sentence in `pages.access.decision`. */
  readonly key:
    | "allowed"
    | "observed"
    | "noPermission"
    | "stoppedPerson"
    | "notAdmitted"
    | "stoppedServer"
    | "stoppedTool"
    | "serverBlocked"
    | "toolNotApproved"
    | "notAvailable";
  /** The values of the sentence, such as a kill switch's reason. */
  readonly values?: Readonly<Record<string, string>>;
}
