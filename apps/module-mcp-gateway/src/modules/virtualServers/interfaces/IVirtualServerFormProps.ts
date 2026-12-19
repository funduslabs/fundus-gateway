import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { VirtualServerFormValues } from "./VirtualServerFormValues.ts";

/** The virtual server the form changes, if any, its save and where "Cancel" leads. */
export interface IVirtualServerFormProps {
  /** The virtual server to change; without it the form creates one. */
  readonly initial?: IVirtualServer;
  /** Whether the save runs. */
  readonly pending: boolean;
  /** The error of the last save, if it failed. */
  readonly error: unknown;
  /** Saves the values, which the form has checked. */
  readonly onSubmit: (values: VirtualServerFormValues) => void;
  /** Where "Cancel" leads. */
  readonly cancelPath: string;
}
