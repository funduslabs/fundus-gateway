import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, Code, PageSection } from "@fundusstack/ui";
import { Link } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRegistrationForm } from "../hooks/useRegistrationForm.ts";
import type { IRegistrationFormProps } from "../interfaces/IRegistrationFormProps.ts";
import type { RegistrationRefusal } from "../interfaces/RegistrationRefusal.ts";
import { isRefusalAtField } from "../services/isRefusalAtField.ts";
import { registrationOf } from "../services/registrationOf.ts";
import { registrationRefusalOf } from "../services/registrationRefusalOf.ts";
import { RegistrationDirectFields } from "./RegistrationDirectFields.tsx";
import { RegistrationNameFields } from "./RegistrationNameFields.tsx";
import { RegistrationOwnerFields } from "./RegistrationOwnerFields.tsx";
import { RegistrationVariableFields } from "./RegistrationVariableFields.tsx";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * The details of the registration: from a template its URL variables, a
 * name and a prefix (both proposed by the template); given directly the
 * name, MCP URL, prefix, description and credential mode. Both need an
 * owner, the session's user or a team.
 * @param props What the form registers from, the state of its request, and what it does.
 * @returns The form.
 */
export function RegistrationForm({ template, pending, error, onSubmit, cancelPath }: IRegistrationFormProps) {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const form = useRegistrationForm(template);
  const refusal = error === null || error === undefined ? undefined : registrationRefusalOf(error);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.setSubmitted(true);
    const registration = registrationOf(form, template, principal.id);
    if (registration !== undefined) onSubmit(registration);
  };
  return (
    <form onSubmit={submit} noValidate aria-label={i18n.t(`${REGISTER}.formLabel`)}>
      <PageSection
        title={
          template === undefined
            ? i18n.t(`${REGISTER}.detailsTitle`)
            : i18n.t(`${REGISTER}.templateTitle`, { name: template.name })
        }
        description={
          template === undefined ? (
            i18n.t(`${REGISTER}.detailsDescription`)
          ) : (
            <Code>{template.url.pattern}</Code>
          )
        }
      >
        <RegistrationVariableFields form={form} template={template} refusal={refusal} />
        <RegistrationNameFields form={form} template={template} refusal={refusal} />
        {template === undefined ? <RegistrationDirectFields form={form} /> : null}
        <RegistrationOwnerFields form={form} />
        <RegistrationFormActions
          refusal={isRefusalAtField(refusal, template) ? undefined : refusal}
          pending={pending}
          cancelPath={cancelPath}
        />
      </PageSection>
    </form>
  );
}

/** A refusal that concerns no field the form shows, and register or cancel. */
function RegistrationFormActions({
  refusal,
  pending,
  cancelPath,
}: {
  readonly refusal: RegistrationRefusal | undefined;
  readonly pending: boolean;
  readonly cancelPath: string;
}) {
  const i18n = useI18n();
  return (
    <>
      {refusal === undefined ? null : (
        <Alert tone="danger" role="alert" title={i18n.t(`${REGISTER}.failedTitle`)}>
          {i18n.t(refusal.key)}
        </Alert>
      )}
      <div>
        <Button type="submit" variant="primary" isLoading={pending}>
          {i18n.t(`${REGISTER}.submit`)}
        </Button>{" "}
        <Button asChild variant="secondary">
          <Link to={cancelPath}>{i18n.t(`${REGISTER}.cancel`)}</Link>
        </Button>
      </div>
    </>
  );
}
