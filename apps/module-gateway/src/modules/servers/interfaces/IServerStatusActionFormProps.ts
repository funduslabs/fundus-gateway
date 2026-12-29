import type { IVersionedServer } from "@fundusstack/gateway-sdk";
import type { IConfirmation } from "../../../interfaces/IConfirmation.ts";
import type { useChangeServerStatus } from "../hooks/useChangeServerStatus.ts";

/** What the form of the status change dialog shows and changes. */
export interface IServerStatusActionFormProps {
  /** Whether the dialog is open, and the server at the version it was opened for. */
  readonly confirmation: IConfirmation<IVersionedServer>;
  /** The reason as entered. */
  readonly reason: string;
  /** Changes the reason. */
  readonly setReason: (reason: string) => void;
  /** Whether the form was submitted once, after which a missing reason shows. */
  readonly isSubmitted: boolean;
  /** Marks the form as submitted. */
  readonly setIsSubmitted: (isSubmitted: boolean) => void;
  /** The mutation that changes the status. */
  readonly change: ReturnType<typeof useChangeServerStatus>;
}
