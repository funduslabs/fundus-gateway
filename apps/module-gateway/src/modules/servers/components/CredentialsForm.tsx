import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { SecretField, usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Field,
  Fieldset,
  Input,
  RadioGroup,
  RadioGroupItem,
} from "@fundusstack/module-sdk/components";
import type { FormEvent, ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { FeatureOffNotice } from "../../../components/FeatureOffNotice.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import { useCredentialsForm } from "../hooks/useCredentialsForm.ts";
import type { ICredentialsForm } from "../interfaces/ICredentialsForm.ts";
import type { ICredentialsFormProps } from "../interfaces/ICredentialsFormProps.ts";
import { credentialsRefusalKeyOf } from "../services/credentialsRefusalKeyOf.ts";
import { suggestedSecretNameOf } from "../services/suggestedSecretNameOf.ts";
import { removesCredential } from "../services/removesCredential.ts";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** A header name (RFC 9110 token). */
const HEADER = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,64}$/u;

/**
 * Chooses or removes the platform secret that holds the server's credential,
 * and how its value is sent, with the `ETag` the credentials were read with.
 * The console never sees a value; the platform creates a new secret. In a
 * demo a secret can only be removed.
 * @param props The server, its credentials as read and how they are saved.
 * @returns The form, or nothing for people who may not manage servers.
 */
export function CredentialsForm({ server, current, save }: ICredentialsFormProps): ReactElement | null {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const form = useCredentialsForm(current);
  const isOff = useIsFeatureOff("connect_servers");
  if (!granted.has(PERMISSIONS.manageServers)) return null;
  if (isOff) return <CredentialsFormOff current={current} save={save} />;
  const { reference, injection, headerName, isSubmitted } = form;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.setIsSubmitted(true);
    if (reference === null) return;
    const name = headerName.trim();
    if (injection === "header" && !HEADER.test(name)) return;
    save.mutate({ reference, ...(injection === "header" ? { injection, headerName: name } : { injection }) });
  };
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={i18n.t(`${CREDENTIALS}.formLabel`)}
      className={STACK_CLASS}
    >
      <Field
        label={i18n.fixed(`${CREDENTIALS}.reference`)}
        description={i18n.fixed(`${CREDENTIALS}.referenceDescription`)}
        error={isSubmitted && reference === null ? i18n.fixed(`${CREDENTIALS}.referenceMissing`) : undefined}
        required
      >
        <SecretField
          value={reference}
          onChange={form.setReference}
          suggestedName={suggestedSecretNameOf(server.prefix, injection)}
        />
      </Field>
      <CredentialsFormInjection form={form} />
      <CredentialsFormButtons current={current} save={save} />
    </form>
  );
}

/** How the credential is sent, and the header's name for a header. */
function CredentialsFormInjection({ form }: { readonly form: ICredentialsForm }) {
  const i18n = useI18n();
  const headerError =
    form.isSubmitted && form.injection === "header" && !HEADER.test(form.headerName.trim())
      ? i18n.fixed(`${CREDENTIALS}.headerInvalid`)
      : undefined;
  return (
    <>
      <Fieldset legend={i18n.fixed(`${CREDENTIALS}.injection`)}>
        <RadioGroup
          value={form.injection}
          onValueChange={(value) => {
            if (value === "authorization_bearer" || value === "header") form.setInjection(value);
          }}
        >
          <RadioGroupItem value="authorization_bearer" label={i18n.fixed(`${CREDENTIALS}.injectionBearer`)} />
          <RadioGroupItem value="header" label={i18n.fixed(`${CREDENTIALS}.injectionHeader`)} />
        </RadioGroup>
      </Fieldset>
      {form.injection === "header" ? (
        <Field label={i18n.fixed(`${CREDENTIALS}.headerName`)} error={headerError} required>
          <Input
            value={form.headerName}
            maxLength={64}
            spellCheck={false}
            placeholder={i18n.t(`${CREDENTIALS}.headerNamePlaceholder`)}
            onChange={(event) => form.setHeaderName(event.target.value)}
          />
        </Field>
      ) : null}
    </>
  );
}

/** What stands in place of the form in a demo: why it is off, and the way to remove the secret there is. */
function CredentialsFormOff({ current, save }: Pick<ICredentialsFormProps, "current" | "save">) {
  return (
    <>
      <FeatureOffNotice feature="connect_servers" />
      <CredentialsFormRefusal save={save} />
      <RemoveCredential current={current} save={save} />
    </>
  );
}

/** Why the last change was refused. */
function CredentialsFormRefusal({ save }: Pick<ICredentialsFormProps, "save">) {
  const i18n = useI18n();
  if (!save.isError) return null;
  return (
    <Alert tone="danger" role="alert" title={i18n.fixed(`${CREDENTIALS}.failedTitle`)}>
      {i18n.fixed(credentialsRefusalKeyOf(save.error))}
    </Alert>
  );
}

/** Removes the server's secret, where it has one. */
function RemoveCredential({ current, save }: Pick<ICredentialsFormProps, "current" | "save">) {
  const i18n = useI18n();
  if (current.reference === null) return null;
  return (
    <Button
      variant="danger"
      className="self-start"
      isLoading={save.isPending && removesCredential(save.variables)}
      onClick={() => save.mutate({ reference: null })}
    >
      {i18n.fixed(`${CREDENTIALS}.remove`)}
    </Button>
  );
}

/** A refused change, and save or remove. */
function CredentialsFormButtons({ current, save }: Pick<ICredentialsFormProps, "current" | "save">) {
  const i18n = useI18n();
  return (
    <>
      <CredentialsFormRefusal save={save} />
      <div>
        <Button
          type="submit"
          variant="primary"
          isLoading={save.isPending && !removesCredential(save.variables)}
        >
          {i18n.fixed(`${CREDENTIALS}.save`)}
        </Button>{" "}
        <RemoveCredential current={current} save={save} />
      </div>
    </>
  );
}
