import { Field, Fieldset, RadioGroup, RadioGroupItem, Textarea } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IRegistrationDirectFieldsProps } from "../interfaces/IRegistrationDirectFieldsProps.ts";
import type { ReactElement } from "react";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/** The credential modes a server given directly may have. */
const CREDENTIAL_MODES = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "stored_secret",
  "oauth_per_person",
] as const;

/**
 * The description and the credential mode of a server given directly.
 * @param props The values of the form.
 * @returns The fields.
 */
export function RegistrationDirectFields({ form }: IRegistrationDirectFieldsProps): ReactElement {
  const i18n = useI18n();
  return (
    <>
      <Field label={i18n.t(`${REGISTER}.descriptionLabel`)}>
        <Textarea
          value={form.description}
          maxLength={1000}
          onChange={(event) => form.setDescription(event.target.value)}
        />
      </Field>
      <Fieldset legend={i18n.t(`${REGISTER}.credentialMode`)}>
        <RadioGroup
          value={form.credentialMode}
          onValueChange={(value) => {
            const mode = CREDENTIAL_MODES.find((candidate) => candidate === value);
            if (mode !== undefined) form.setCredentialMode(mode);
          }}
        >
          {CREDENTIAL_MODES.map((mode) => (
            <RadioGroupItem
              key={mode}
              value={mode}
              label={i18n.t(`pages.servers.credentialMode.${mode}`)}
              description={i18n.t(`${REGISTER}.credentialModeDescription.${mode}`)}
            />
          ))}
        </RadioGroup>
      </Fieldset>
    </>
  );
}
