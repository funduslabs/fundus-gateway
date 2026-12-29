import { Field, Input } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IRegistrationVariableFieldsProps } from "../interfaces/IRegistrationVariableFieldsProps.ts";
import type { ReactNode } from "react";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * The template's URL variables, each required, with a refusal of its value.
 * @param props The values of the form, the template and a refusal.
 * @returns The fields, or nothing without a template.
 */
export function RegistrationVariableFields({
  form,
  template,
  refusal,
}: IRegistrationVariableFieldsProps): ReactNode {
  const i18n = useI18n();
  const { variables, setVariables, isSubmitted } = form;
  return (
    template?.url.variables.map((variable) => (
      <Field
        key={variable.name}
        label={variable.label[i18n.language === "de" ? "de" : "en"]}
        description={i18n.t(`${REGISTER}.variableExample`, { example: variable.example })}
        error={
          (isSubmitted && (variables[variable.name] ?? "").trim() === ""
            ? i18n.fixed(`${REGISTER}.variableRequired`)
            : undefined) ??
          (refusal?.field === `variable:${variable.name}` ? i18n.fixed(refusal.key) : undefined)
        }
        required
      >
        <Input
          value={variables[variable.name] ?? ""}
          maxLength={253}
          spellCheck={false}
          onChange={(event) =>
            setVariables((current) => ({ ...current, [variable.name]: event.target.value }))
          }
        />
      </Field>
    )) ?? null
  );
}
