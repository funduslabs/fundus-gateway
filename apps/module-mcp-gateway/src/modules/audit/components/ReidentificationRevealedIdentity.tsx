import type { IRevealedReidentification } from "@fundusstack/mcp-gateway-sdk";
import { Alert, Code, DescriptionList, PageSection, Text } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationRevealedIdentityProps } from "../interfaces/IReidentificationRevealedIdentityProps.ts";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/** A client of the revealed identity, per cited call. */
type RevealedClient = IRevealedReidentification["identity"]["clients"][number];

/**
 * The identity behind the pseudonym, for the cited calls only, marked as a
 * re-identified view that was recorded and is shown this once.
 * @param props The identity the gateway revealed.
 * @returns The section.
 */
export function ReidentificationRevealedIdentity({ revealed }: IReidentificationRevealedIdentityProps) {
  const i18n = useI18n();
  const { identity, reidentification } = revealed;
  return (
    <PageSection
      data-identity=""
      title={i18n.t(`${DETAIL}.identityTitle`)}
      description={i18n.t(`${DETAIL}.identityDescription`, { count: reidentification.auditRecordIds.length })}
    >
      <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.reidentifiedTitle`)}>
        {i18n.t(`${DETAIL}.reidentifiedDescription`, { pseudonym: reidentification.pseudonym })}
      </Alert>
      <DescriptionList
        items={[
          {
            key: "name",
            term: i18n.t(`${DETAIL}.identityName`),
            details:
              identity.displayName === null ? (
                <Text tone="muted">{i18n.t(`${DETAIL}.identityNameUnknown`)}</Text>
              ) : (
                identity.displayName
              ),
          },
          {
            key: "userId",
            term: i18n.t(`${DETAIL}.identityUserId`),
            details: <Code>{identity.userId}</Code>,
          },
          ...identity.clients.map((client) => ({
            key: client.auditRecordId,
            term: <ClientTerm client={client} />,
            details: <ClientName client={client} />,
          })),
        ]}
      />
    </PageSection>
  );
}

/** "Client of <call>", with the label the log names the client by. */
function ClientTerm({ client }: { readonly client: RevealedClient }) {
  const i18n = useI18n();
  return (
    <>
      {i18n.t(`${DETAIL}.identityClient`)} <Code>{client.auditRecordId}</Code>
      {client.client === null
        ? null
        : ` ${i18n.t(`${DETAIL}.identityClientLabel`, { label: client.client })}`}
    </>
  );
}

/** The client of a cited call: its name, its id, or that it is unknown. */
function ClientName({ client }: { readonly client: RevealedClient }) {
  const i18n = useI18n();
  if (client.clientName !== null) return <>{client.clientName}</>;
  return client.clientId === null ? (
    <Text tone="muted">{i18n.t(`${DETAIL}.identityClientUnknown`)}</Text>
  ) : (
    <Code>{client.clientId}</Code>
  );
}
