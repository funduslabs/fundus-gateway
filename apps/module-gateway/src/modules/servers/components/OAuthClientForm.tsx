import { SecretField } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  CopyButton,
  Field,
  Fieldset,
  Input,
  RadioGroup,
  RadioGroupItem,
} from "@fundusstack/module-sdk/components";
import type { FormEvent, ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { OAUTH_CLIENT_METHODS } from "../constants/OAUTH_CLIENT_METHODS.ts";
import { useOAuthClientForm } from "../hooks/useOAuthClientForm.ts";
import type { IOAuthClientErrors } from "../interfaces/IOAuthClientErrors.ts";
import type { IOAuthClientForm } from "../interfaces/IOAuthClientForm.ts";
import type { IOAuthClientProps } from "../interfaces/IOAuthClientProps.ts";
import type { IOAuthClientSecretProps } from "../interfaces/IOAuthClientSecretProps.ts";
import { credentialsRefusalKeyOf } from "../services/credentialsRefusalKeyOf.ts";
import { oauthClientChangesOf } from "../services/oauthClientChangesOf.ts";
import { oauthClientErrorsOf } from "../services/oauthClientErrorsOf.ts";
import { suggestedSecretNameOf } from "../services/suggestedSecretNameOf.ts";
import { OAuthClientScopes } from "./OAuthClientScopes.tsx";
import { RemoveOAuthClient } from "./RemoveOAuthClient.tsx";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** Texts of `pages.servers.credentials.oauth`. */
const OAUTH = `${CREDENTIALS}.oauth`;

/**
 * Sets, changes or removes the OAuth client an administrator registered at
 * the provider by hand, and the scopes the gateway asks for. Its secret is a platform secret, whose value the
 * console never sees. Says what a change does to people's connections: the
 * gateway uses none until somebody connects with the new configuration, and
 * then those made with the same client at the same issuer.
 * @param props The server, its OAuth configuration and how it is saved.
 * @returns The form.
 */
export function OAuthClientForm({ server, oauth, save }: IOAuthClientProps): ReactElement {
  const i18n = useI18n();
  const form = useOAuthClientForm(oauth);
  const errors = oauthClientErrorsOf(form.values);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.setIsSubmitted(true);
    if (Object.keys(errors).length === 0) save.mutate(oauthClientChangesOf(form.values));
  };
  const shown = form.isSubmitted ? errors : {};
  return (
    <form onSubmit={submit} noValidate aria-label={i18n.t(`${OAUTH}.title`)} className={STACK_CLASS}>
      {oauth.redirectUri === null ? null : <OAuthClientRedirectUri value={oauth.redirectUri} />}
      <OAuthClientIdentity form={form} errors={shown} />
      <OAuthClientAuthentication form={form} errors={shown} prefix={server.prefix} />
      <OAuthClientScopes form={form} errors={shown} />
      <OAuthClientFormEnd oauth={oauth} save={save} />
    </form>
  );
}

/** The callback URL the provider has to know the client with. */
function OAuthClientRedirectUri({ value }: { readonly value: string }) {
  const i18n = useI18n();
  return (
    <Field
      label={i18n.fixed(`${OAUTH}.redirectUri`)}
      description={i18n.fixed(`${OAUTH}.redirectUriDescription`)}
    >
      <Input
        readOnly
        value={value}
        spellCheck={false}
        onFocus={(event) => event.target.select()}
        trailing={<CopyButton value={value} label={i18n.t(`${OAUTH}.copyRedirectUri`)} />}
      />
    </Field>
  );
}

/** The client's ID and its issuer. */
function OAuthClientIdentity({
  form: { values, change },
  errors,
}: {
  readonly form: IOAuthClientForm;
  readonly errors: IOAuthClientErrors;
}) {
  const i18n = useI18n();
  return (
    <>
      <Field
        label={i18n.fixed(`${OAUTH}.clientId`)}
        error={errors.clientId && i18n.fixed(`${OAUTH}.${errors.clientId}`)}
        required
      >
        <Input
          value={values.clientId}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => change({ clientId: event.target.value })}
        />
      </Field>
      <Field
        label={i18n.fixed(`${OAUTH}.issuer`)}
        description={i18n.fixed(`${OAUTH}.issuerDescription`)}
        error={errors.issuer && i18n.fixed(`${OAUTH}.${errors.issuer}`)}
        required={values.method !== "none"}
      >
        <Input
          value={values.issuer}
          spellCheck={false}
          placeholder={i18n.t(`${OAUTH}.issuerPlaceholder`)}
          onChange={(event) => change({ issuer: event.target.value })}
        />
      </Field>
    </>
  );
}

/** The platform secret that holds the client's secret, or a new one named after the server. */
function OAuthClientSecret({ form, errors, prefix }: IOAuthClientSecretProps) {
  const i18n = useI18n();
  return (
    <Field
      label={i18n.fixed(`${OAUTH}.clientSecret`)}
      description={i18n.fixed(`${CREDENTIALS}.referenceDescription`)}
      error={errors.clientSecretReference && i18n.fixed(`${OAUTH}.${errors.clientSecretReference}`)}
      required
    >
      <SecretField
        value={form.values.clientSecretReference}
        onChange={(clientSecretReference) => form.change({ clientSecretReference })}
        suggestedName={suggestedSecretNameOf(prefix, "oauth_client")}
      />
    </Field>
  );
}

/** How the client authenticates at the issuer and, unless it is a public one, the platform secret it does so with. */
function OAuthClientAuthentication({ form, errors, prefix }: IOAuthClientSecretProps) {
  const i18n = useI18n();
  return (
    <>
      <Fieldset legend={i18n.fixed(`${OAUTH}.method`)}>
        <RadioGroup
          value={form.values.method}
          onValueChange={(value) => {
            const method = OAUTH_CLIENT_METHODS.find((known) => known === value);
            if (method !== undefined) form.change({ method });
          }}
        >
          {OAUTH_CLIENT_METHODS.map((method) => (
            <RadioGroupItem key={method} value={method} label={i18n.fixed(`${OAUTH}.methodName.${method}`)} />
          ))}
        </RadioGroup>
      </Fieldset>
      {form.values.method === "none" ? null : (
        <OAuthClientSecret form={form} errors={errors} prefix={prefix} />
      )}
    </>
  );
}

/** What a change does to people's connections, a refused change, and save or remove. */
function OAuthClientFormEnd({ oauth, save }: Omit<IOAuthClientProps, "server">) {
  const i18n = useI18n();
  return (
    <>
      <Alert tone="warning" title={i18n.fixed(`${OAUTH}.effectTitle`)}>
        {i18n.fixed(`${OAUTH}.effect`)}
      </Alert>
      {save.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${CREDENTIALS}.failedTitle`)}>
          {i18n.fixed(credentialsRefusalKeyOf(save.error))}
        </Alert>
      ) : null}
      <div>
        <Button type="submit" variant="primary" isLoading={save.isPending}>
          {i18n.fixed(`${CREDENTIALS}.save`)}
        </Button>{" "}
        {oauth.clientId === null ? null : <RemoveOAuthClient oauth={oauth} save={save} />}
      </div>
    </>
  );
}
