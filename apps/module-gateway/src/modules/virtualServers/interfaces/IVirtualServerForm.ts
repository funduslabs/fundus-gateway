import type { FormEvent, RefObject } from "react";
import type { IVirtualServerFormFields } from "./IVirtualServerFormFields.ts";
import type { IVirtualServerToolSelection } from "./IVirtualServerToolSelection.ts";
import type { IVirtualServerFormErrors } from "./IVirtualServerFormErrors.ts";
import type { IVirtualServerSaveError } from "./IVirtualServerSaveError.ts";

/** The state of the virtual server form: its values, their problems and its save. */
export interface IVirtualServerForm {
  /** The form element, to focus its first problem. */
  readonly ref: RefObject<HTMLFormElement | null>;
  /** Whether it creates a virtual server; otherwise it changes one. */
  readonly isCreating: boolean;
  /** The name, URL name and description. */
  readonly fields: IVirtualServerFormFields;
  /** The selected tools. */
  readonly tools: IVirtualServerToolSelection;
  /** What is wrong with the values. */
  readonly errors: IVirtualServerFormErrors;
  /** The failed save, if the last one failed. */
  readonly saveError: IVirtualServerSaveError | undefined;
  /** A problem's message, once the form was submitted. */
  readonly shown: (message: string | undefined) => string | undefined;
  /** Checks the values and saves them when they are valid. */
  readonly submit: (event: FormEvent) => void;
}
