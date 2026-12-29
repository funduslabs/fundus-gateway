import { Field, Input, Textarea } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IVirtualServerFormDetailsProps } from "../interfaces/IVirtualServerFormDetailsProps.ts";
import { VIRTUAL_SERVER_RULES } from "../services/VIRTUAL_SERVER_RULES.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * The name, URL name and description of the virtual server form.
 * @param props The form.
 * @returns The section with the fields.
 */
export function VirtualServerFormDetails({ form }: IVirtualServerFormDetailsProps): ReactElement {
  const i18n = useI18n();
  const { fields, errors, shown } = form;
  return (
    <ConsoleSection title={i18n.fixed(`${FORM}.detailsTitle`)} layout="split">
      <Field
        label={i18n.fixed(`${FORM}.name`)}
        description={i18n.fixed(`${FORM}.nameDescription`)}
        error={shown(errors.name)}
        required
      >
        <Input
          value={fields.name}
          onChange={(event) => fields.changeName(event.target.value)}
          maxLength={VIRTUAL_SERVER_RULES.maxNameLength}
          autoComplete="off"
        />
      </Field>
      <VirtualServerFormDetailsSlug form={form} />
      <Field label={i18n.fixed(`${FORM}.description`)} error={shown(errors.description)}>
        <Textarea
          value={fields.description}
          onChange={(event) => fields.changeDescription(event.target.value)}
          maxLength={VIRTUAL_SERVER_RULES.maxDescriptionLength}
          rows={3}
        />
      </Field>
    </ConsoleSection>
  );
}

/** The URL name: editable when creating, fixed when changing. */
function VirtualServerFormDetailsSlug({ form }: IVirtualServerFormDetailsProps) {
  const i18n = useI18n();
  const { fields, errors, saveError, shown } = form;
  if (!form.isCreating) {
    return (
      <Field label={i18n.fixed(`${FORM}.slug`)} description={i18n.fixed(`${FORM}.slugFixed`)}>
        <Input value={fields.slug} readOnly spellCheck={false} />
      </Field>
    );
  }
  return (
    <Field
      label={i18n.fixed(`${FORM}.slug`)}
      description={i18n.fixed(`${FORM}.slugDescription`)}
      error={saveError?.isAboutSlug ? i18n.fixed(saveError.key) : shown(errors.slug)}
      required
    >
      <Input
        value={fields.slug}
        onChange={(event) => fields.changeSlug(event.target.value)}
        maxLength={63}
        autoComplete="off"
        spellCheck={false}
      />
    </Field>
  );
}
