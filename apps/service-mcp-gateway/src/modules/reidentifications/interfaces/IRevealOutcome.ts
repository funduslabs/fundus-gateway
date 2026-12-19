import type { IReidentificationView } from "./IReidentificationView.ts";

/**
 * What the reveal's transaction found: the identity, or that the person was
 * deleted (`erased`) or the re-identification predates a database restore
 * (`restored`).
 */
export type IRevealOutcome =
  | {
      /** The revealed re-identification with its approval request. */
      readonly view: IReidentificationView;
      /** The platform's id of the user behind the pseudonym. */
      readonly userId: string;
      /** The client of each cited audit record, as the record names it. */
      readonly clients: readonly {
        /** The cited audit record, UUIDv7. */
        readonly auditRecordId: string;
        /** The label of the record's client number; `null` without one. */
        readonly client: string | null;
        /** The client's id as the record holds it. */
        readonly clientId: string | null;
        /** The client's name as the record holds it. */
        readonly clientName: string | null;
      }[];
    }
  | "erased"
  | "restored";
