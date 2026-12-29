import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import { Code, DescriptionList } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * The URL name, description and the times of creation and last change.
 * @param props The virtual server.
 * @returns The section with the properties.
 */
export function VirtualServerPropertiesSection({
  virtualServer,
}: {
  readonly virtualServer: IVirtualServer;
}): ReactElement {
  const i18n = useI18n();
  const dateTime = { dateStyle: "medium", timeStyle: "short" } as const;
  return (
    <ConsoleSection title={i18n.fixed(`${DETAIL}.propertiesTitle`)}>
      <DescriptionList
        items={[
          { key: "slug", term: i18n.fixed(`${DETAIL}.slug`), details: <Code>{virtualServer.slug}</Code> },
          {
            key: "description",
            term: i18n.fixed(`${DETAIL}.descriptionTerm`),
            details:
              virtualServer.description === ""
                ? i18n.fixed(`${DETAIL}.noDescription`)
                : virtualServer.description,
          },
          {
            key: "createdAt",
            term: i18n.fixed(`${DETAIL}.createdAt`),
            details: i18n.formatDate(virtualServer.createdAt, dateTime),
          },
          {
            key: "updatedAt",
            term: i18n.fixed(`${DETAIL}.updatedAt`),
            details: i18n.formatDate(virtualServer.updatedAt, dateTime),
          },
        ]}
      />
    </ConsoleSection>
  );
}
