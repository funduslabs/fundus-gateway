import { isFundusError } from "@funduslabs/core";
import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type {
  Server,
  ServerCredentialsChanges,
  VersionedServerCredentials,
} from "@funduslabs/mcp-gateway-sdk";
import {
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  useServerCredentials,
} from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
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
} from "@funduslabs/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** A secret reference the gateway resolves (ADR 0019 §2): Vault or Azure Key Vault. */
const REFERENCE = /^(vault|azkv):\/\/\S+$/u;

/** A header name (RFC 9110 token). */
const HEADER = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,64}$/u;

/** Whether a change removes the secret reference (`{ reference: null }`). */
function removes(changes: ServerCredentialsChanges | undefined): boolean {
  return changes !== undefined && "reference" in changes && changes.reference === null;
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
    default:
  }
  if (error.status === 412) return `${CREDENTIALS}.errorChanged`;
  if (error.status === 400) return `${CREDENTIALS}.errorInvalid`;
  return `${CREDENTIALS}.errorUnknown`;
}

/**
 * How the gateway reaches the server's target system: the credential mode
 * and, for a secret reference or dynamic secret, where the credential lies
 * and how it is sent. Never a value: the gateway resolves the reference on
 * every request. Administrators set or remove the reference here.
 */
export function ServerCredentialsTab({ server }: { readonly server: Server }) {
  const { i18n } = usePlatform();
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
  const configurable = current.mode === "secret_reference" || current.mode === "dynamic_secret";
  return (
    <PageSection title={i18n.t(`${CREDENTIALS}.title`)} description={i18n.t(`${CREDENTIALS}.description`)}>
      <DescriptionList
        items={[
          {
            key: "mode",
            term: i18n.t(`${CREDENTIALS}.mode`),
            details: i18n.t(`pages.servers.credentialMode.${current.mode}`),
          },
          ...(configurable
            ? [
                {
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

/** Sets or removes the secret reference, with the `ETag` it was read with. */
function CredentialsForm({
  server,
  current,
}: {
  readonly server: Server;
  readonly current: VersionedServerCredentials;
}) {
  const { i18n, notifications, permissions: granted } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [reference, setReference] = useState(current.reference ?? "");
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
  const referenceError =
    submitted && !REFERENCE.test(reference.trim()) ? i18n.t(`${CREDENTIALS}.referenceInvalid`) : undefined;
  const headerError =
    submitted && injection === "header" && !HEADER.test(headerName.trim())
      ? i18n.t(`${CREDENTIALS}.headerInvalid`)
      : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!REFERENCE.test(reference.trim())) return;
    if (injection === "header" && !HEADER.test(headerName.trim())) return;
    save.mutate(
      injection === "header"
        ? { reference: reference.trim(), injection, headerName: headerName.trim() }
        : { reference: reference.trim(), injection },
    );
  };
  return (
    <form onSubmit={submit} noValidate aria-label={i18n.t(`${CREDENTIALS}.formLabel`)}>
      <Field
        label={i18n.t(`${CREDENTIALS}.reference`)}
        description={i18n.t(`${CREDENTIALS}.referenceDescription`)}
        error={referenceError}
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
        <Button type="submit" variant="primary" loading={save.isPending && !removes(save.variables)}>
          {i18n.t(`${CREDENTIALS}.save`)}
        </Button>{" "}
        {current.reference === null ? null : (
          <Button
            variant="danger"
            loading={save.isPending && removes(save.variables)}
            onClick={() => save.mutate({ reference: null })}
          >
            {i18n.t(`${CREDENTIALS}.remove`)}
          </Button>
        )}
      </div>
    </form>
  );
}
