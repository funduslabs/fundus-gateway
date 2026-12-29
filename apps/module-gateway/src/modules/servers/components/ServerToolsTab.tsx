import type { IServer, ITool } from "@fundusstack/gateway-sdk";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  Button,
  Code,
  Spinner,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { TOOL_TONE } from "../constants/TOOL_TONE.ts";
import type { IServerToolsTabProps } from "../interfaces/IServerToolsTabProps.ts";
import { ToolDefinition } from "./ToolDefinition.tsx";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.servers.tools`. */
const TOOLS = "pages.servers.tools";

/**
 * The server's tools as its last discovery or check listed them, each with
 * the status of its definition, its pin (the hash of the approved
 * definition) and the definition itself; a changed one links to its
 * re-approval.
 * @param props The server the tab shows.
 * @returns The tab.
 */
export function ServerToolsTab({ server }: IServerToolsTabProps): ReactElement {
  const i18n = useI18n();
  const tools = useAllServerTools(server.id);
  if (tools.data === undefined) {
    if (tools.isError) return <ServerToolsTabFailed onRetry={() => void tools.refetch()} />;
    return <Spinner label={i18n.t(`${TOOLS}.loading`)} />;
  }
  return (
    <ConsoleSection
      title={i18n.fixed(`${TOOLS}.title`)}
      description={i18n.t(`${TOOLS}.description`, { count: tools.data.length })}
    >
      {tools.data.length === 0 ? (
        <Text tone="muted">
          {i18n.fixed(server.discoveredAt === null ? `${TOOLS}.notDiscovered` : `${TOOLS}.none`)}
        </Text>
      ) : (
        <ServerToolsTabList server={server} tools={tools.data} />
      )}
    </ConsoleSection>
  );
}

/** The tools, each opening to its definition. */
function ServerToolsTabList({
  server,
  tools,
}: {
  readonly server: IServer;
  readonly tools: readonly ITool[];
}) {
  const i18n = useI18n();
  return (
    <Accordion type="multiple">
      {tools.map((tool) => (
        <AccordionItem key={tool.id} value={tool.id}>
          <AccordionTrigger>
            <Code>{tool.exposedName}</Code>{" "}
            <StatusIndicator tone={TOOL_TONE[tool.status]}>
              {i18n.fixed(`${TOOLS}.status.${tool.status}`)}
            </StatusIndicator>
          </AccordionTrigger>
          <AccordionContent className={STACK_CLASS}>
            <ToolDefinition server={server} tool={tool} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

/** Says that the tools could not be read, with the way to read them again. */
function ServerToolsTabFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${TOOLS}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.servers.retry")}
        </Button>
      }
    >
      {i18n.fixed("pages.servers.loadFailedDescription")}
    </Alert>
  );
}
