import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import { Field, Fieldset, RadioGroup, RadioGroupItem, Textarea } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IRegistrationDirectFieldsProps } from "../interfaces/IRegistrationDirectFieldsProps.ts";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/** The credential modes a server given directly may have. */
const credentialModes = [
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
export function RegistrationDirectFields({ form }: IRegistrationDirectFieldsProps) {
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
          onValueChange={(value) => form.setCredentialMode(value as IServer["credentialMode"])}
        >
          {credentialModes.map((mode) => (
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
