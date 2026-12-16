import { type RefObject, useEffect, useRef } from "react";

/**
 * After a refused save, focus goes to the first problem of the form: an
 * invalid field, else an error message.
 * @param attempt How often the form was submitted.
 * @param error The error of the last save, if it failed.
 * @returns The ref for the form element.
 */
export function useFocusFirstProblem(attempt: number, error: unknown): RefObject<HTMLFormElement | null> {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (attempt === 0 && error == null) return;
    const problem = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-error]');
    problem?.focus();
  }, [attempt, error]);
  return form;
}
