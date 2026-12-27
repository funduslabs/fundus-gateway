import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import {
  Code,
  CopyButton,
  DescriptionList,
  type IDescriptionListItem,
} from "@fundusstack/module-sdk/components";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IServerOverviewTabProps } from "../interfaces/IServerOverviewTabProps.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.servers.detail`. */
const DETAIL = "pages.servers.detail";

/** How the overview shows a time. */
const DATE_TIME = { dateStyle: "medium", timeStyle: "short" } as const;

/**
 * What the server is: its endpoint, prefix, owner, credential mode, template and times.
 * @param props The server the tab shows.
 * @returns The tab.
 */
export function ServerOverviewTab({ server }: IServerOverviewTabProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsoleSection title={i18n.t(`${DETAIL}.overviewTitle`)}>
      <DescriptionList items={[...endpointItemsOf(i18n, server), ...recordItemsOf(i18n, server)]} />
    </ConsoleSection>
  );
}

/** Its endpoint, prefix, owner and credential mode. */
function endpointItemsOf(i18n: IConsoleI18n, server: IServer): IDescriptionListItem[] {
  return [
    {
      key: "url",
      term: i18n.t(`${DETAIL}.url`),
      details: (
        <>
          <Code className="break-all">{server.url}</Code>{" "}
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
    { key: "owner", term: i18n.t(`${DETAIL}.owner`), details: <PrincipalName principal={server.owner} /> },
    {
      key: "credentialMode",
      term: i18n.t(`${DETAIL}.credentialMode`),
      details: i18n.t(`pages.servers.credentialMode.${server.credentialMode}`),
    },
  ];
}

/** Its template, description and times. */
function recordItemsOf(i18n: IConsoleI18n, server: IServer): IDescriptionListItem[] {
  return [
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
          : i18n.formatDate(server.discoveredAt, DATE_TIME),
    },
    {
      key: "createdAt",
      term: i18n.t(`${DETAIL}.createdAt`),
      details: i18n.formatDate(server.createdAt, DATE_TIME),
    },
    {
      key: "updatedAt",
      term: i18n.t(`${DETAIL}.updatedAt`),
      details: i18n.formatDate(server.updatedAt, DATE_TIME),
    },
  ];
}
