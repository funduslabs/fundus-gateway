import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import {
  Alert,
  Code,
  DataTable,
  Heading,
  type IDataTableColumn,
  Link,
  Spinner,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { useVirtualServerToolRows } from "../hooks/useVirtualServerToolRows.ts";
import type { ISizedTool } from "../interfaces/ISizedTool.ts";
import type { IToolListSize } from "../interfaces/IToolListSize.ts";
import { toolListSizeOf } from "../services/toolListSizeOf.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.detail.size`. */
const SIZE = "pages.virtualServers.detail.size";

/**
 * How much of the AI model's context the tool list takes, as an estimate,
 * with the tools that have the longest descriptions and a hint when the
 * list is unusually large.
 * @param props The virtual server.
 * @returns The section with the size.
 */
export function VirtualServerToolListSizeSection({
  virtualServer,
}: {
  readonly virtualServer: IVirtualServer;
}): ReactElement {
  const i18n = useI18n();
  const tools = useVirtualServerToolRows(virtualServer);
  const size = toolListSizeOf(tools.rows);
  return (
    <ConsoleSection title={i18n.fixed(`${SIZE}.title`)} description={i18n.fixed(`${SIZE}.description`)}>
      {tools.isLoading ? (
        <Spinner label={i18n.t(`${SIZE}.loading`)} />
      ) : size === undefined ? (
        <Text tone="muted">{i18n.fixed(`${SIZE}.unknown`)}</Text>
      ) : (
        <VirtualServerToolListSizeSectionResult size={size} />
      )}
    </ConsoleSection>
  );
}

/** The estimated size, the hint and the longest descriptions. */
function VirtualServerToolListSizeSectionResult({ size }: { readonly size: IToolListSize }) {
  const i18n = useI18n();
  return (
    <div className="flex flex-col gap-4">
      {size.isLarge ? (
        <Alert tone="warning" title={i18n.fixed(`${SIZE}.largeTitle`)}>
          {i18n.fixed(`${SIZE}.largeDescription`)}
        </Alert>
      ) : null}
      <Text>
        {i18n.t(`${SIZE}.estimate`, { count: size.toolCount, tokens: i18n.formatNumber(size.tokens) })}
      </Text>
      {size.longestDescriptions.length === 0 ? null : (
        <>
          <Heading level={3} size="sm">
            {i18n.fixed(`${SIZE}.longestCaption`)}
          </Heading>
          <DataTable
            columns={longestDescriptionColumns(i18n)}
            rows={size.longestDescriptions}
            getRowId={(tool) => tool.toolId}
            caption={i18n.t(`${SIZE}.longestCaption`)}
          />
        </>
      )}
    </div>
  );
}

/** The columns: the tool, its server, the length of its description and its estimated size. */
function longestDescriptionColumns(i18n: IConsoleI18n): IDataTableColumn<ISizedTool>[] {
  return [
    {
      id: "exposedName",
      header: i18n.fixed("pages.virtualServers.detail.columnExposedName"),
      cell: (tool) => <Code>{tool.exposedName}</Code>,
    },
    {
      id: "server",
      header: i18n.fixed("pages.virtualServers.detail.columnServer"),
      cell: (tool) => <SizedToolServer tool={tool} />,
    },
    {
      id: "descriptionLength",
      header: i18n.fixed(`${SIZE}.columnDescription`),
      cell: (tool) => i18n.formatNumber(tool.descriptionLength),
    },
    {
      id: "tokens",
      header: i18n.fixed(`${SIZE}.columnTokens`),
      cell: (tool) => i18n.formatNumber(tool.tokens),
    },
  ];
}

/** The server of a tool, linked to its page. */
function SizedToolServer({ tool }: { readonly tool: ISizedTool }) {
  const path = useConsolePath();
  return (
    <Link asChild>
      <RouterLink to={path(consoleAreas.servers, tool.serverId)}>{tool.serverName}</RouterLink>
    </Link>
  );
}
