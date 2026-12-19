import { Field, Input } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import { PREFIX } from "../constants/PREFIX.ts";
import type { IRegistrationForm } from "../interfaces/IRegistrationForm.ts";
import type { IRegistrationNameFieldsProps } from "../interfaces/IRegistrationNameFieldsProps.ts";
import type { IRegistrationRefusal } from "../interfaces/IRegistrationRefusal.ts";
import { prefixFromName } from "../services/prefixFromName.ts";
import type { ReactElement } from "react";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * The name, which proposes the prefix until it is entered; the MCP URL of a
 * server given directly; and the prefix.
 * @param props The values of the form, the template and a refusal.
 * @returns The fields.
 */
export function RegistrationNameFields({
  form,
  template,
  refusal,
}: IRegistrationNameFieldsProps): ReactElement {
  const i18n = useI18n();
  const { name, setName, isPrefixEdited, setPrefix, isSubmitted } = form;
  return (
    <>
      <Field
        label={i18n.t(`${REGISTER}.name`)}
        error={isSubmitted && name.trim() === "" ? i18n.t(`${REGISTER}.nameRequired`) : undefined}
        required
      >
        <Input
          value={name}
          maxLength={100}
          onChange={(event) => {
            setName(event.target.value);
            if (!isPrefixEdited) setPrefix(prefixFromName(event.target.value));
          }}
        />
      </Field>
      {template === undefined ? <RegistrationNameFieldsUrl form={form} refusal={refusal} /> : null}
      <RegistrationNameFieldsPrefix form={form} refusal={refusal} />
    </>
  );
}

/** The MCP URL of a server given directly. */
function RegistrationNameFieldsUrl({
  form,
  refusal,
}: {
  readonly form: IRegistrationForm;
  readonly refusal: IRegistrationRefusal | undefined;
}) {
  const i18n = useI18n();
  const urlError =
    form.isSubmitted && !URL.canParse(form.url.trim()) ? i18n.t(`${REGISTER}.urlInvalid`) : undefined;
  return (
    <Field
      label={i18n.t(`${REGISTER}.url`)}
      description={i18n.t(`${REGISTER}.urlDescription`)}
      error={urlError ?? (refusal?.field === "url" ? i18n.t(refusal.key) : undefined)}
      required
    >
      <Input
        type="url"
        value={form.url}
        maxLength={2048}
        spellCheck={false}
        placeholder={i18n.t(`${REGISTER}.urlPlaceholder`)}
        onChange={(event) => form.setUrl(event.target.value)}
      />
    </Field>
  );
}

/** The prefix of the server's tools; entering it stops the name from proposing it. */
function RegistrationNameFieldsPrefix({
  form,
  refusal,
}: {
  readonly form: IRegistrationForm;
  readonly refusal: IRegistrationRefusal | undefined;
}) {
  const i18n = useI18n();
  const { prefix } = form;
  const prefixError =
    form.isSubmitted && !PREFIX.test(prefix) ? i18n.t(`${REGISTER}.prefixInvalid`) : undefined;
  return (
    <Field
      label={i18n.t(`${REGISTER}.prefix`)}
      description={i18n.t(`${REGISTER}.prefixDescription`, { prefix: prefix === "" ? "prefix" : prefix })}
      error={prefixError ?? (refusal?.field === "prefix" ? i18n.t(refusal.key) : undefined)}
      required
    >
      <Input
        value={prefix}
        maxLength={20}
        spellCheck={false}
        onChange={(event) => {
          form.setPrefix(event.target.value);
          form.setIsPrefixEdited(true);
        }}
      />
    </Field>
  );
}
