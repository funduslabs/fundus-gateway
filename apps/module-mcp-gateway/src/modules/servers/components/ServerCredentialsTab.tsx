import type { IVersionedServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import { useServerCredentials } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Button,
  Code,
  DescriptionList,
  type IDescriptionListItem,
  PageSection,
  Spinner,
} from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IServerCredentialsTabProps } from "../interfaces/IServerCredentialsTabProps.ts";
import { CredentialsForm } from "./CredentialsForm.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/**
 * How the gateway reaches the server's target system: the credential mode
 * and, for a secret reference or dynamic secret, where the credential lies
 * and how it is sent, for a stored secret whether it is stored. Never a
 * value: the gateway resolves the reference, or decrypts the stored secret,
 * on every request. Administrators set or remove the reference, or store a
 * secret, here; a stored secret is written only.
 * @param props The server the tab shows.
 * @returns The tab.
 */
export function ServerCredentialsTab({ server }: IServerCredentialsTabProps): ReactElement {
  const i18n = useI18n();
  const credentials = useServerCredentials(server.id);
  if (credentials.data === undefined) {
    if (credentials.isError) return <ServerCredentialsTabFailed onRetry={() => void credentials.refetch()} />;
    return <Spinner label={i18n.t(`${CREDENTIALS}.loading`)} />;
  }
  const current = credentials.data;
  const isStored = current.mode === "stored_secret";
  const configurable = isStored || current.mode === "secret_reference" || current.mode === "dynamic_secret";
  return (
    <PageSection
      title={i18n.t(`${CREDENTIALS}.title`)}
      description={i18n.t(`${CREDENTIALS}.${isStored ? "storedDescription" : "description"}`)}
    >
      <DescriptionList
        items={[
          {
            key: "mode",
            term: i18n.t(`${CREDENTIALS}.mode`),
            details: i18n.t(`pages.servers.credentialMode.${current.mode}`),
          },
          ...(configurable ? configurationItemsOf(i18n, current) : []),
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

/** Says that the credentials could not be read, with the way to read them again. */
function ServerCredentialsTabFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t(`${CREDENTIALS}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.t("pages.servers.retry")}
        </Button>
      }
    >
      {i18n.t(`${CREDENTIALS}.loadFailedDescription`)}
    </Alert>
  );
}

/** Whether the secret is stored, or where the credential lies, and how it is sent. */
function configurationItemsOf(
  i18n: IConsoleI18n,
  current: IVersionedServerCredentials,
): IDescriptionListItem[] {
  return [
    current.mode === "stored_secret"
      ? {
          key: "secret",
          term: i18n.t(`${CREDENTIALS}.secret`),
          details: i18n.t(`${CREDENTIALS}.${current.isSecretStored ? "secretStored" : "noSecret"}`),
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
  ];
}
