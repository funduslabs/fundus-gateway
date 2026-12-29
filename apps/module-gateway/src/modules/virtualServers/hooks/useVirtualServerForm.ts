import { useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IVirtualServerForm } from "../interfaces/IVirtualServerForm.ts";
import type { IVirtualServerFormProps } from "../interfaces/IVirtualServerFormProps.ts";
import { saveErrorOf } from "../services/saveErrorOf.ts";
import { virtualServerFormErrorsOf } from "../services/virtualServerFormErrorsOf.ts";
import { useFocusFirstProblem } from "./useFocusFirstProblem.ts";
import { useVirtualServerFormFields } from "./useVirtualServerFormFields.ts";
import { useVirtualServerToolSelection } from "./useVirtualServerToolSelection.ts";

/**
 * The state of the virtual server form: its values, what is wrong with
 * them once it was submitted, and its save, which only valid values reach.
 * @param props The virtual server to change, the save and its state.
 * @returns The form's state.
 */
export function useVirtualServerForm(props: IVirtualServerFormProps): IVirtualServerForm {
  const { initial, isPending, error, onSubmit, onInvalid } = props;
  const i18n = useI18n();
  const fields = useVirtualServerFormFields(initial);
  const tools = useVirtualServerToolSelection(initial);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ref = useFocusFirstProblem(attempt, error);
  const isCreating = initial === undefined;
  const values = {
    name: fields.name.trim(),
    slug: fields.slug,
    description: fields.description,
    toolIds: tools.toolIds,
  };
  const errors = virtualServerFormErrorsOf({ values, isCreating, goneCount: tools.gone.length }, i18n);
  const isValid =
    Object.values(errors).every((message) => message === undefined) && tools.colliding.size === 0;
  return {
    ref,
    isCreating,
    fields,
    tools,
    errors,
    saveError: error === null || error === undefined ? undefined : saveErrorOf(error),
    shown: (message) => (isSubmitted ? message : undefined),
    submit: (event) => {
      event.preventDefault();
      setIsSubmitted(true);
      setAttempt((count) => count + 1);
      if (isPending) return;
      if (!isValid) return onInvalid?.();
      onSubmit(values);
    },
  };
}
