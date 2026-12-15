import type { Server } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@funduslabs/module-sdk";
import { Code, CopyButton, DescriptionList, PageSection } from "@funduslabs/ui";
import { PrincipalName } from "../../console/PrincipalName.tsx";

/** Texts of `pages.servers.detail`. */
const DETAIL = "pages.servers.detail";

/** What the server is: its endpoint, prefix, owner, credential mode, template and times. */
export function ServerOverviewTab({ server }: { readonly server: Server }) {
  const { i18n } = usePlatform();
  const dateTime = { dateStyle: "medium", timeStyle: "short" } as const;
  return (
    <PageSection title={i18n.t(`${DETAIL}.overviewTitle`)}>
      <DescriptionList
        items={[
          {
            key: "url",
            term: i18n.t(`${DETAIL}.url`),
            details: (
              <>
                <Code>{server.url}</Code>{" "}
                <CopyButton
                  value={server.url}
                  label={i18n.t(`${DETAIL}.copyUrl`)}
                  copiedLabel={i18n.t(`${DETAIL}.copied`)}
                  failedLabel={i18n.t(`${DETAIL}.copyFailed`)}
                />
              </>
            ),
          },
          {
            key: "prefix",
            term: i18n.t(`${DETAIL}.prefix`),
            details: (
              <>
                <Code>{server.prefix}</Code> {i18n.t(`${DETAIL}.prefixHint`, { prefix: server.prefix })}
              </>
            ),
          },
          {
            key: "owner",
            term: i18n.t(`${DETAIL}.owner`),
            details: <PrincipalName principal={server.owner} />,
          },
          {
            key: "credentialMode",
            term: i18n.t(`${DETAIL}.credentialMode`),
            details: i18n.t(`pages.servers.credentialMode.${server.credentialMode}`),
          },
          {
            key: "template",
            term: i18n.t(`${DETAIL}.template`),
            details:
              server.template === null ? (
                i18n.t(`${DETAIL}.noTemplate`)
              ) : (
                <>
                  <Code>{server.template.id}</Code>{" "}
                  {i18n.t(`${DETAIL}.templateVersion`, { version: server.template.version })}
                </>
              ),
          },
          {
            key: "descriptionTerm",
            term: i18n.t(`${DETAIL}.descriptionTerm`),
            details: server.description === "" ? i18n.t(`${DETAIL}.noDescription`) : server.description,
          },
          {
            key: "discoveredAt",
            term: i18n.t(`${DETAIL}.discoveredAt`),
            details:
              server.discoveredAt === null
                ? i18n.t("pages.servers.notDiscovered")
                : i18n.formatDate(server.discoveredAt, dateTime),
          },
          {
            key: "createdAt",
            term: i18n.t(`${DETAIL}.createdAt`),
            details: i18n.formatDate(server.createdAt, dateTime),
          },
          {
            key: "updatedAt",
            term: i18n.t(`${DETAIL}.updatedAt`),
            details: i18n.formatDate(server.updatedAt, dateTime),
          },
        ]}
      />
    </PageSection>
  );
}
