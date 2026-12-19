import type { IVirtualServerFormValues } from "./IVirtualServerFormValues.ts";

/** What the form's values are checked with. */
export interface IVirtualServerFormErrorsOfArgs {
  /** The values, the name trimmed. */
  readonly values: IVirtualServerFormValues;
  /** Whether the form creates the virtual server; only then the URL name can be set. */
  readonly isCreating: boolean;
  /** How many picked tools are no longer selectable. */
  readonly goneCount: number;
}
