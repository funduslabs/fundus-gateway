import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IVersionedServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, Field, Fieldset, Input, RadioGroup, RadioGroupItem } from "@fundusstack/ui";
import type { FormEvent, ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useCredentialsForm } from "../hooks/useCredentialsForm.ts";
import { useSaveServerCredentials } from "../hooks/useSaveServerCredentials.ts";
import { CredentialsFormValue } from "./CredentialsFormValue.tsx";
import type { ICredentialsForm } from "../interfaces/ICredentialsForm.ts";
import type { ICredentialsFormProps } from "../interfaces/ICredentialsFormProps.ts";
import { REFERENCE } from "../constants/REFERENCE.ts";
import { SECRET } from "../constants/SECRET.ts";
import { credentialsRefusalKeyOf } from "../services/credentialsRefusalKeyOf.ts";
import { removesCredential } from "../services/removesCredential.ts";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** A header name (RFC 9110 token). */
const HEADER = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,64}$/u;

/**
 * Sets or removes the secret reference, or stores or removes the secret of a
 * `stored_secret` server, with the `ETag` it was read with. A stored secret
 * is never read back, so its field starts empty.
 * @param props The server and its credentials as read.
 * @returns The form, or nothing for people who may not manage servers.
 */
export function CredentialsForm({ server, current }: ICredentialsFormProps): ReactElement | null {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const isStored = current.mode === "stored_secret";
  const form = useCredentialsForm(current);
  const save = useSaveServerCredentials({ serverId: server.id, etag: current.etag });
  if (!granted.has(PERMISSIONS.manageServers)) return null;
  const { reference, secret, injection, headerName } = form;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.setIsSubmitted(true);
    if (!(isStored ? SECRET.test(secret) : REFERENCE.test(reference.trim()))) return;
    if (injection === "header" && !HEADER.test(headerName.trim())) return;
    const sent = injection === "header" ? { injection, headerName: headerName.trim() } : { injection };
    save.mutate(isStored ? { secret, ...sent } : { reference: reference.trim(), ...sent });
  };
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={i18n.t(`${CREDENTIALS}.${isStored ? "secretFormLabel" : "formLabel"}`)}
    >
      <CredentialsFormValue form={form} isStored={isStored} />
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
      ? i18n.t(`${CREDENTIALS}.headerInvalid`)
      : undefined;
  return (
    <>
      <Fieldset legend={i18n.t(`${CREDENTIALS}.injection`)}>
        <RadioGroup
          value={form.injection}
          onValueChange={(value) => {
            if (value === "authorization_bearer" || value === "header") form.setInjection(value);
          }}
        >
          <RadioGroupItem value="authorization_bearer" label={i18n.t(`${CREDENTIALS}.injectionBearer`)} />
          <RadioGroupItem value="header" label={i18n.t(`${CREDENTIALS}.injectionHeader`)} />
        </RadioGroup>
      </Fieldset>
      {form.injection === "header" ? (
        <Field label={i18n.t(`${CREDENTIALS}.headerName`)} error={headerError} required>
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

/** A refused change, and save or remove. */
function CredentialsFormButtons({
  current,
  save,
}: {
  readonly current: IVersionedServerCredentials;
  readonly save: ReturnType<typeof useSaveServerCredentials>;
}) {
  const i18n = useI18n();
  const isStored = current.mode === "stored_secret";
  return (
    <>
      {save.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${CREDENTIALS}.failedTitle`)}>
          {i18n.t(credentialsRefusalKeyOf(save.error))}
        </Alert>
      ) : null}
      <div>
        <Button
          type="submit"
          variant="primary"
          isLoading={save.isPending && !removesCredential(save.variables)}
        >
          {i18n.t(`${CREDENTIALS}.${isStored ? "saveSecret" : "save"}`)}
        </Button>{" "}
        {(isStored ? !current.isSecretStored : current.reference === null) ? null : (
          <Button
            variant="danger"
            isLoading={save.isPending && removesCredential(save.variables)}
            onClick={() => save.mutate(isStored ? { secret: null } : { reference: null })}
          >
            {i18n.t(`${CREDENTIALS}.${isStored ? "removeSecret" : "remove"}`)}
          </Button>
        )}
      </div>
    </>
  );
}
