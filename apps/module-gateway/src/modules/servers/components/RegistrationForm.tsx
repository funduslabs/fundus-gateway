import type { ITemplate } from "@fundusstack/gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, Code } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import type { FormEvent, ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRegistrationForm } from "../hooks/useRegistrationForm.ts";
import type { IRegistrationFormProps } from "../interfaces/IRegistrationFormProps.ts";
import type { IRegistrationRefusal } from "../interfaces/IRegistrationRefusal.ts";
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
export function RegistrationForm(props: IRegistrationFormProps): ReactElement {
  const { template, isPending, error, onSubmit, onInvalid, cancelPath } = props;
  const i18n = useI18n();
  const { principal } = usePlatform();
  const form = useRegistrationForm(template);
  const refusal = error === null || error === undefined ? undefined : registrationRefusalOf(error);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.setIsSubmitted(true);
    const registration = registrationOf(form, template, principal.id);
    if (registration === undefined) return onInvalid();
    onSubmit(registration);
  };
  return (
    <form onSubmit={submit} noValidate aria-label={i18n.t(`${REGISTER}.formLabel`)} className={STACK_CLASS}>
      <ConsoleSection
        title={
          template === undefined
            ? i18n.fixed(`${REGISTER}.detailsTitle`)
            : i18n.t(`${REGISTER}.templateTitle`, { name: template.name })
        }
        description={<RegistrationFormDescription template={template} />}
      >
        <RegistrationVariableFields form={form} template={template} refusal={refusal} />
        <RegistrationNameFields form={form} template={template} refusal={refusal} />
        {template === undefined ? <RegistrationDirectFields form={form} /> : null}
        <RegistrationOwnerFields form={form} />
        <RegistrationFormActions
          refusal={isRefusalAtField(refusal, template) ? undefined : refusal}
          isPending={isPending}
          cancelPath={cancelPath}
        />
      </ConsoleSection>
    </form>
  );
}

/** What the form registers: the URL pattern of the template, or a server given directly. */
function RegistrationFormDescription({ template }: { readonly template: ITemplate | undefined }) {
  const i18n = useI18n();
  return template === undefined ? (
    i18n.fixed(`${REGISTER}.detailsDescription`)
  ) : (
    <Code>{template.url.pattern}</Code>
  );
}

/** A refusal that concerns no field the form shows, and register or cancel. */
function RegistrationFormActions({
  refusal,
  isPending,
  cancelPath,
}: {
  readonly refusal: IRegistrationRefusal | undefined;
  readonly isPending: boolean;
  readonly cancelPath: string;
}) {
  const i18n = useI18n();
  return (
    <>
      {refusal === undefined ? null : (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${REGISTER}.failedTitle`)}>
          {i18n.fixed(refusal.key)}
        </Alert>
      )}
      <div>
        <Button type="submit" variant="primary" isLoading={isPending}>
          {i18n.fixed(`${REGISTER}.submit`)}
        </Button>{" "}
        <Button asChild variant="secondary">
          <Link to={cancelPath}>{i18n.fixed(`${REGISTER}.cancel`)}</Link>
        </Button>
      </div>
    </>
  );
}
