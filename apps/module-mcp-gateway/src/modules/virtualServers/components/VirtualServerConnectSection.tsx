import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { CopyButton, Field, Input, PageSection } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import { mcpUrlOf } from "../services/mcpUrlOf.ts";
import type { ReactElement } from "react";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * The MCP URL clients connect to, to copy.
 * @param props The virtual server.
 * @returns The section with the URL.
 */
export function VirtualServerConnectSection({
  virtualServer,
}: {
  readonly virtualServer: IVirtualServer;
}): ReactElement {
  const i18n = useI18n();
  const url = mcpUrlOf(window.location.origin, virtualServer.slug);
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.connectTitle`)}
      description={i18n.t(`${DETAIL}.connectDescription`)}
    >
      <Field label={i18n.t(`${DETAIL}.mcpUrl`)}>
        <Input
          readOnly
          value={url}
          spellCheck={false}
          onFocus={(event) => event.target.select()}
          trailing={
            <CopyButton
              value={url}
              label={i18n.t(`${DETAIL}.copyUrl`)}
              copiedLabel={i18n.t(`${DETAIL}.copied`)}
              failedLabel={i18n.t(`${DETAIL}.copyFailed`)}
            />
          }
        />
      </Field>
    </PageSection>
  );
}
