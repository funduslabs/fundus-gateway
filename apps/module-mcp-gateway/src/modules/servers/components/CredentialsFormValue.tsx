import { Field, Input } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import { REFERENCE } from "../constants/REFERENCE.ts";
import { SECRET } from "../constants/SECRET.ts";
import type { ICredentialsForm } from "../interfaces/ICredentialsForm.ts";
import type { ICredentialsFormValueProps } from "../interfaces/ICredentialsFormValueProps.ts";
import type { ReactElement } from "react";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/**
 * The secret to store, or the secret reference, with its error once the form was submitted.
 * @param props The values of the form, and whether a secret is stored.
 * @returns The field.
 */
export function CredentialsFormValue({ form, isStored }: ICredentialsFormValueProps): ReactElement {
  const i18n = useI18n();
  const valueValid = isStored ? SECRET.test(form.secret) : REFERENCE.test(form.reference.trim());
  const error =
    form.isSubmitted && !valueValid
      ? i18n.t(`${CREDENTIALS}.${isStored ? "secretInvalid" : "referenceInvalid"}`)
      : undefined;
  return isStored ? (
    <CredentialsFormSecret form={form} error={error} />
  ) : (
    <CredentialsFormReference form={form} error={error} />
  );
}

/** The secret to store, never read back. */
function CredentialsFormSecret({
  form,
  error,
}: {
  readonly form: ICredentialsForm;
  readonly error: string | undefined;
}) {
  const i18n = useI18n();
  return (
    <Field
      label={i18n.t(`${CREDENTIALS}.secret`)}
      description={i18n.t(`${CREDENTIALS}.secretDescription`)}
      error={error}
      required
    >
      <Input
        type="password"
        value={form.secret}
        maxLength={8192}
        spellCheck={false}
        autoComplete="new-password"
        onChange={(event) => form.setSecret(event.target.value)}
      />
    </Field>
  );
}

/** The secret reference. */
function CredentialsFormReference({
  form,
  error,
}: {
  readonly form: ICredentialsForm;
  readonly error: string | undefined;
}) {
  const i18n = useI18n();
  return (
    <Field
      label={i18n.t(`${CREDENTIALS}.reference`)}
      description={i18n.t(`${CREDENTIALS}.referenceDescription`)}
      error={error}
      required
    >
      <Input
        value={form.reference}
        maxLength={1024}
        spellCheck={false}
        autoComplete="off"
        placeholder={i18n.t(`${CREDENTIALS}.referencePlaceholder`)}
        onChange={(event) => form.setReference(event.target.value)}
      />
    </Field>
  );
}
