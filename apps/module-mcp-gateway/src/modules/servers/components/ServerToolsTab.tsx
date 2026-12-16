import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Server, Tool } from "@fundusstack/mcp-gateway-sdk";
import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  Button,
  Code,
  CodeBlock,
  DescriptionList,
  Link,
  PageSection,
  Spinner,
  StatusIndicator,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServerTools } from "../../../hooks/useServerDirectory.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.servers.tools`. */
const TOOLS = "pages.servers.tools";

/** The tone of a tool's definition status: only an approved definition is served. */
const toolTone = {
  approved: "success",
  pending_approval: "warning",
  changed: "warning",
  rejected: "danger",
} as const satisfies Record<Tool["status"], string>;

/**
 * The server's tools as its last discovery or check listed them, each with
 * the status of its definition, its pin (the hash of the approved
 * definition) and the definition itself; a changed one links to its
 * re-approval.
 */
export function ServerToolsTab({ server }: { readonly server: Server }) {
  const i18n = useI18n();
  const tools = useAllServerTools(server.id);
  if (tools.data === undefined) {
    if (tools.isError) {
      return (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${TOOLS}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void tools.refetch()}>
              {i18n.t("pages.servers.retry")}
            </Button>
          }
        >
          {i18n.t("pages.servers.loadFailedDescription")}
        </Alert>
      );
    }
    return <Spinner label={i18n.t(`${TOOLS}.loading`)} />;
  }
  return (
    <PageSection
      title={i18n.t(`${TOOLS}.title`)}
      description={i18n.t(`${TOOLS}.description`, { count: tools.data.length })}
    >
      {tools.data.length === 0 ? (
        <Text tone="muted">
          {i18n.t(server.discoveredAt === null ? `${TOOLS}.notDiscovered` : `${TOOLS}.none`)}
        </Text>
      ) : (
        <Accordion type="multiple">
          {tools.data.map((tool) => (
            <AccordionItem key={tool.id} value={tool.id}>
              <AccordionTrigger>
                <Code>{tool.exposedName}</Code>{" "}
                <StatusIndicator tone={toolTone[tool.status]}>
                  {i18n.t(`${TOOLS}.status.${tool.status}`)}
                </StatusIndicator>
              </AccordionTrigger>
              <AccordionContent>
                <ToolDefinition server={server} tool={tool} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </PageSection>
  );
}

/** One tool's definition as listed and its pin. */
function ToolDefinition({ server, tool }: { readonly server: Server; readonly tool: Tool }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const mayApprove = granted.has(permissions.approveServers);
  const approvals = useApprovals({ filter: { subject: [tool.id], status: ["pending"] } });
  const approval =
    tool.status === "changed" || tool.status === "pending_approval" ? approvals.data?.items[0] : undefined;
  const dateTime = { dateStyle: "medium", timeStyle: "short" } as const;
  return (
    <>
      {tool.status === "changed" ? (
        <Alert
          tone="warning"
          title={i18n.t(`${TOOLS}.changedTitle`)}
          actions={
            mayApprove && approval !== undefined ? (
              <Button asChild variant="secondary">
                <RouterLink to={path(consoleAreas.approvals, approval.id)}>
                  {i18n.t(`${TOOLS}.reviewChange`)}
                </RouterLink>
              </Button>
            ) : undefined
          }
        >
          {i18n.t(mayApprove ? `${TOOLS}.changedApprover` : `${TOOLS}.changedDescription`)}
        </Alert>
      ) : null}
      <DescriptionList
        items={[
          { key: "name", term: i18n.t(`${TOOLS}.name`), details: <Code>{tool.name}</Code> },
          ...(tool.title === null
            ? []
            : [{ key: "title", term: i18n.t(`${TOOLS}.toolTitle`), details: tool.title }]),
          {
            key: "description",
            term: i18n.t(`${TOOLS}.toolDescription`),
            details: tool.description ?? i18n.t(`${TOOLS}.noDescription`),
          },
          {
            key: "pin",
            term: i18n.t(`${TOOLS}.pin`),
            details:
              tool.approvedDefinitionHash === null ? (
                i18n.t(`${TOOLS}.notPinned`)
              ) : (
                <>
                  <Code>{tool.approvedDefinitionHash.slice(0, 12)}</Code>{" "}
                  {tool.approvedAt === null
                    ? null
                    : i18n.t(`${TOOLS}.pinnedAt`, { date: i18n.formatDate(tool.approvedAt, dateTime) })}
                </>
              ),
          },
          {
            key: "listed",
            term: i18n.t(`${TOOLS}.listedHash`),
            details: <Code>{tool.definitionHash.slice(0, 12)}</Code>,
          },
        ]}
      />
      <Text weight="medium">{i18n.t(`${TOOLS}.inputSchema`)}</Text>
      <CodeBlock code={JSON.stringify(tool.inputSchema, null, 2)} />
      {tool.outputSchema === null ? null : (
        <>
          <Text weight="medium">{i18n.t(`${TOOLS}.outputSchema`)}</Text>
          <CodeBlock code={JSON.stringify(tool.outputSchema, null, 2)} />
        </>
      )}
      {server.status === "approved" && tool.status === "approved" ? (
        <Link asChild>
          <RouterLink to={path(consoleAreas.access, "servers", server.id)}>
            {i18n.t(`${TOOLS}.permissionsLink`)}
          </RouterLink>
        </Link>
      ) : null}
    </>
  );
}
