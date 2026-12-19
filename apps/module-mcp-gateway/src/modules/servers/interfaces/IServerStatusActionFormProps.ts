import type { IVersionedServer } from "@fundusstack/mcp-gateway-sdk";
import type { useChangeServerStatus } from "../hooks/useChangeServerStatus.ts";

/** What the form of the status change dialog shows and changes. */
export interface IServerStatusActionFormProps {
  /** The server at the version the dialog was opened for. */
  readonly server: IVersionedServer;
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
  /** Closes the dialog. */
  readonly onCancel: () => void;
}
