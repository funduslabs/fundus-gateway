import { Field, Input } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IOAuthClientScopesProps } from "../interfaces/IOAuthClientScopesProps.ts";

/** Texts of `pages.servers.credentials.oauth`. */
const OAUTH = "pages.servers.credentials.oauth";

/**
 * The scopes the gateway asks people to grant, separated by spaces. Empty
 * leaves them to the target: those its challenge or metadata names.
 * @param props The form and the errors to show.
 * @returns The field.
 */
export function OAuthClientScopes({
  form: { values, change },
  errors,
}: IOAuthClientScopesProps): ReactElement {
  const i18n = useI18n();
  return (
    <Field
      label={i18n.fixed(`${OAUTH}.scopes`)}
      description={i18n.fixed(`${OAUTH}.scopesDescription`)}
      error={errors.scopes && i18n.fixed(`${OAUTH}.${errors.scopes}`)}
    >
      <Input
        value={values.scopes}
        spellCheck={false}
        autoComplete="off"
        placeholder={i18n.t(`${OAUTH}.scopesPlaceholder`)}
        onChange={(event) => change({ scopes: event.target.value })}
      />
    </Field>
  );
}
