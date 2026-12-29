import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import type { IVirtualServerFormValues } from "./IVirtualServerFormValues.ts";

/** The virtual server the form changes, if any, its save and where "Cancel" leads. */
export interface IVirtualServerFormProps {
  /** The virtual server to change; without it the form creates one. */
  readonly initial?: IVirtualServer;
  /** Whether the save runs. */
  readonly isPending: boolean;
  /** The error of the last save, if it failed. */
  readonly error: unknown;
  /** Saves the values, which the form has checked. */
  readonly onSubmit: (values: IVirtualServerFormValues) => void;
  /** Called when the form is submitted with values its check refuses. */
  readonly onInvalid?: () => void;
  /** Where "Cancel" leads. */
  readonly cancelPath: string;
}
