import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import { CopyButton, Field, Input } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { mcpUrlOf } from "../services/mcpUrlOf.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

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
    <ConsoleSection
      title={i18n.fixed(`${DETAIL}.connectTitle`)}
      description={i18n.fixed(`${DETAIL}.connectDescription`)}
    >
      <Field label={i18n.fixed(`${DETAIL}.mcpUrl`)}>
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
    </ConsoleSection>
  );
}
