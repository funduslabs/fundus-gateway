import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type {
  Server,
  ServerCredentialsChanges,
  VersionedServerCredentials,
} from "@fundusstack/mcp-gateway-sdk";
import {
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  useServerCredentials,
} from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  DescriptionList,
  Field,
  Fieldset,
  Input,
  PageSection,
  RadioGroup,
  RadioGroupItem,
  Spinner,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** A secret reference the gateway resolves: Vault or Azure Key Vault. */
const REFERENCE = /^(vault|azkv):\/\/\S+$/u;

/** A header name (RFC 9110 token). */
const HEADER = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,64}$/u;

/** A secret a header can carry: printable ASCII without leading or trailing spaces, as the gateway accepts it. */
const SECRET = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** Whether a change removes the secret reference or the stored secret (`{ reference: null }`, `{ secret: null }`). */
function removes(changes: ServerCredentialsChanges | undefined): boolean {
  return (
    changes !== undefined &&
    (("reference" in changes && changes.reference === null) ||
      ("secret" in changes && changes.secret === null))
  );
}

/** The message of a refused change, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (!isFundusError(error)) return `${CREDENTIALS}.errorUnknown`;
  switch (error.code) {
    case "secret_provider_missing":
      return `${CREDENTIALS}.errorProviderMissing`;
    case "credential_unavailable":
      return `${CREDENTIALS}.errorUnavailable`;
    case "credential_rejected":
    case "upstream_unauthorized":
      return `${CREDENTIALS}.errorRejected`;
    case "discovery_failed":
      return `${CREDENTIALS}.errorDiscoveryFailed`;
    case "credentials_not_configurable":
      return `${CREDENTIALS}.errorNotConfigurable`;
    case "secret_storage_unavailable":
      return `${CREDENTIALS}.errorStorageUnavailable`;
    default:
  }
  if (error.status === 412) return `${CREDENTIALS}.errorChanged`;
  if (error.status === 400) return `${CREDENTIALS}.errorInvalid`;
  return `${CREDENTIALS}.errorUnknown`;
}

/**
 * How the gateway reaches the server's target system: the credential mode
 * and, for a secret reference or dynamic secret, where the credential lies
 * and how it is sent, for a stored secret whether it is stored. Never a
 * value: the gateway resolves the reference, or decrypts the stored secret,
 * on every request. Administrators set or remove the reference, or store a
 * secret, here; a stored secret is written only.
 */
export function ServerCredentialsTab({ server }: { readonly server: Server }) {
  const i18n = useI18n();
  const credentials = useServerCredentials(server.id);
  if (credentials.data === undefined) {
    if (credentials.isError) {
      return (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${CREDENTIALS}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void credentials.refetch()}>
              {i18n.t("pages.servers.retry")}
            </Button>
          }
        >
          {i18n.t(`${CREDENTIALS}.loadFailedDescription`)}
        </Alert>
      );
    }
    return <Spinner label={i18n.t(`${CREDENTIALS}.loading`)} />;
  }
  const current = credentials.data;
  const stored = current.mode === "stored_secret";
  const configurable = stored || current.mode === "secret_reference" || current.mode === "dynamic_secret";
  return (
    <PageSection
      title={i18n.t(`${CREDENTIALS}.title`)}
      description={i18n.t(`${CREDENTIALS}.${stored ? "storedDescription" : "description"}`)}
    >
      <DescriptionList
        items={[
          {
            key: "mode",
            term: i18n.t(`${CREDENTIALS}.mode`),
            details: i18n.t(`pages.servers.credentialMode.${current.mode}`),
          },
          ...(configurable
            ? [
                stored
                  ? {
                      key: "secret",
                      term: i18n.t(`${CREDENTIALS}.secret`),
                      details: i18n.t(`${CREDENTIALS}.${current.secretStored ? "secretStored" : "noSecret"}`),
                    }
                  : {
                      key: "reference",
                      term: i18n.t(`${CREDENTIALS}.reference`),
                      details:
                        current.reference === null ? (
                          i18n.t(`${CREDENTIALS}.noReference`)
                        ) : (
                          <Code>{current.reference}</Code>
                        ),
                    },
                {
                  key: "injection",
                  term: i18n.t(`${CREDENTIALS}.injection`),
                  details:
                    current.injection === null ? (
                      "—"
                    ) : current.injection === "header" ? (
                      <>
                        {i18n.t(`${CREDENTIALS}.injectionHeader`)} <Code>{current.headerName}</Code>
                      </>
                    ) : (
                      i18n.t(`${CREDENTIALS}.injectionBearer`)
                    ),
                },
              ]
            : []),
        ]}
      />
      {configurable ? (
        <CredentialsForm key={current.etag} server={server} current={current} />
      ) : (
        <Alert tone="info" title={i18n.t(`${CREDENTIALS}.modeFixedTitle`)}>
          {i18n.t(`${CREDENTIALS}.modeFixed.${current.mode}`)}
        </Alert>
      )}
    </PageSection>
  );
}

/**
 * Sets or removes the secret reference, or stores or removes the secret of a
 * `stored_secret` server, with the `ETag` it was read with. A stored secret
 * is never read back, so its field starts empty.
 */
function CredentialsForm({
  server,
  current,
}: {
  readonly server: Server;
  readonly current: VersionedServerCredentials;
}) {
  const i18n = useI18n();
  const { notifications, permissions: granted } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const stored = current.mode === "stored_secret";
  const [reference, setReference] = useState(current.reference ?? "");
  const [secret, setSecret] = useState("");
  const [injection, setInjection] = useState<"authorization_bearer" | "header">(
    current.injection ?? "authorization_bearer",
  );
  const [headerName, setHeaderName] = useState(current.headerName ?? "");
  const [submitted, setSubmitted] = useState(false);
  const save = useMutation({
    mutationFn: (changes: ServerCredentialsChanges) =>
      client.servers.updateCredentials(server.id, changes, { ifMatch: current.etag }),
    onSuccess: async (saved) => {
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "credentials", server.id), saved);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "approvals") });
      notifications.toast({ title: i18n.t(`${CREDENTIALS}.saved`), tone: "success" });
    },
    // Another change won: read the configuration again.
    onError: (error) => {
      if (isFundusError(error) && error.status === 412)
        void queryClient.invalidateQueries({
          queryKey: mcpGatewayQueryKey(scope, "servers", "credentials", server.id),
        });
    },
  });
  if (!granted.has(permissions.manageServers)) return null;
  const valueValid = stored ? SECRET.test(secret) : REFERENCE.test(reference.trim());
  const valueError =
    submitted && !valueValid
      ? i18n.t(`${CREDENTIALS}.${stored ? "secretInvalid" : "referenceInvalid"}`)
      : undefined;
  const headerError =
    submitted && injection === "header" && !HEADER.test(headerName.trim())
      ? i18n.t(`${CREDENTIALS}.headerInvalid`)
      : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!valueValid) return;
    if (injection === "header" && !HEADER.test(headerName.trim())) return;
    const sent = injection === "header" ? { injection, headerName: headerName.trim() } : { injection };
    save.mutate(stored ? { secret, ...sent } : { reference: reference.trim(), ...sent });
  };
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={i18n.t(`${CREDENTIALS}.${stored ? "secretFormLabel" : "formLabel"}`)}
    >
      {stored ? (
        <Field
          label={i18n.t(`${CREDENTIALS}.secret`)}
          description={i18n.t(`${CREDENTIALS}.secretDescription`)}
          error={valueError}
          required
        >
          <Input
            type="password"
            value={secret}
            maxLength={8192}
            spellCheck={false}
            autoComplete="new-password"
            onChange={(event) => setSecret(event.target.value)}
          />
        </Field>
      ) : (
        <Field
          label={i18n.t(`${CREDENTIALS}.reference`)}
          description={i18n.t(`${CREDENTIALS}.referenceDescription`)}
          error={valueError}
          required
        >
          <Input
            value={reference}
            maxLength={1024}
            spellCheck={false}
            autoComplete="off"
            placeholder="vault://secret/mcp/jira#token"
            onChange={(event) => setReference(event.target.value)}
          />
        </Field>
      )}
      <Fieldset legend={i18n.t(`${CREDENTIALS}.injection`)}>
        <RadioGroup value={injection} onValueChange={(value) => setInjection(value as typeof injection)}>
          <RadioGroupItem value="authorization_bearer" label={i18n.t(`${CREDENTIALS}.injectionBearer`)} />
          <RadioGroupItem value="header" label={i18n.t(`${CREDENTIALS}.injectionHeader`)} />
        </RadioGroup>
      </Fieldset>
      {injection === "header" ? (
        <Field label={i18n.t(`${CREDENTIALS}.headerName`)} error={headerError} required>
          <Input
            value={headerName}
            maxLength={64}
            spellCheck={false}
            placeholder="X-API-Key"
            onChange={(event) => setHeaderName(event.target.value)}
          />
        </Field>
      ) : null}
      {save.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${CREDENTIALS}.failedTitle`)}>
          {i18n.t(refusalKeyOf(save.error))}
        </Alert>
      ) : null}
      <div>
        <Button type="submit" variant="primary" isLoading={save.isPending && !removes(save.variables)}>
          {i18n.t(`${CREDENTIALS}.${stored ? "saveSecret" : "save"}`)}
        </Button>{" "}
        {(stored ? !current.secretStored : current.reference === null) ? null : (
          <Button
            variant="danger"
            isLoading={save.isPending && removes(save.variables)}
            onClick={() => save.mutate(stored ? { secret: null } : { reference: null })}
          >
            {i18n.t(`${CREDENTIALS}.${stored ? "removeSecret" : "remove"}`)}
          </Button>
        )}
      </div>
    </form>
  );
}
