import type { IVersionedServerCredentials } from "@fundusstack/gateway-sdk";
import { useServerCredentials } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  Code,
  DescriptionList,
  type IDescriptionListItem,
  Spinner,
} from "@fundusstack/module-sdk/components";
import { SecretField } from "@fundusstack/module-sdk";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { useSaveServerCredentials } from "../hooks/useSaveServerCredentials.ts";
import type { ICredentialsFormProps } from "../interfaces/ICredentialsFormProps.ts";
import type { IServerCredentialsTabProps } from "../interfaces/IServerCredentialsTabProps.ts";
import { CredentialsForm } from "./CredentialsForm.tsx";
import { OAuthClientSection } from "./OAuthClientSection.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/**
 * How the gateway reaches the server's target system: the credential mode
 * and, for a shared credential, the platform secret that holds it and how it
 * is sent, never its value; for people's own accounts, the OAuth client they
 * connect with. Administrators choose or remove the secret and the client here.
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
  return <ServerCredentialsConfiguration server={server} current={credentials.data} />;
}

/**
 * The configuration as read, and the form of its mode. A form starts anew
 * with every version; the request does not, so its refusal stays visible
 * when the form was filled with somebody else's change.
 */
function ServerCredentialsConfiguration({ server, current }: Omit<ICredentialsFormProps, "save">) {
  const save = useSaveServerCredentials({ serverId: server.id, etag: current.etag });
  return (
    <>
      <ServerCredentialMode server={server} current={current} save={save} />
      {current.oauth === null ? null : (
        <OAuthClientSection key={current.etag} server={server} oauth={current.oauth} save={save} />
      )}
    </>
  );
}

/** The credential mode and, for a shared credential, its secret and the form that changes it. */
function ServerCredentialMode({ server, current, save }: ICredentialsFormProps) {
  const i18n = useI18n();
  const isConfigurable = current.mode === "secret_reference";
  return (
    <ConsoleSection
      title={i18n.fixed(`${CREDENTIALS}.title`)}
      description={isConfigurable ? i18n.fixed(`${CREDENTIALS}.description`) : undefined}
    >
      <DescriptionList
        items={[
          {
            key: "mode",
            term: i18n.fixed(`${CREDENTIALS}.mode`),
            details: i18n.fixed(`pages.servers.credentialMode.${current.mode}`),
          },
          ...(isConfigurable ? configurationItemsOf(i18n, current) : []),
        ]}
      />
      {isConfigurable ? (
        <CredentialsForm key={current.etag} server={server} current={current} save={save} />
      ) : null}
      {current.mode === "none" ? (
        <Alert tone="info" title={i18n.fixed(`${CREDENTIALS}.modeFixedTitle`)}>
          {i18n.fixed(`${CREDENTIALS}.modeFixed`)}
        </Alert>
      ) : null}
    </ConsoleSection>
  );
}

/** Says that the credentials could not be read, with the way to read them again. */
function ServerCredentialsTabFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${CREDENTIALS}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.servers.retry")}
        </Button>
      }
    >
      {i18n.fixed(`${CREDENTIALS}.loadFailedDescription`)}
    </Alert>
  );
}

/** The platform secret that holds the credential, and how it is sent. */
function configurationItemsOf(
  i18n: IConsoleI18n,
  current: IVersionedServerCredentials,
): IDescriptionListItem[] {
  return [
    {
      key: "reference",
      term: i18n.fixed(`${CREDENTIALS}.reference`),
      details:
        current.reference === null ? (
          i18n.fixed(`${CREDENTIALS}.noReference`)
        ) : (
          <SecretField value={current.reference} />
        ),
    },
    {
      key: "injection",
      term: i18n.fixed(`${CREDENTIALS}.injection`),
      details:
        current.injection === null ? (
          "—"
        ) : current.injection === "header" ? (
          <>
            {i18n.fixed(`${CREDENTIALS}.injectionHeader`)} <Code>{current.headerName}</Code>
          </>
        ) : (
          i18n.fixed(`${CREDENTIALS}.injectionBearer`)
        ),
    },
  ];
}
