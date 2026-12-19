import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IApproval, ITool } from "@fundusstack/mcp-gateway-sdk";
import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  CodeBlock,
  DescriptionList,
  type IDescriptionListItem,
  Link,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IToolDefinitionProps } from "../interfaces/IToolDefinitionProps.ts";

/** Texts of `pages.servers.tools`. */
const TOOLS = "pages.servers.tools";

/** How a pin's time is shown. */
const dateTime = { dateStyle: "medium", timeStyle: "short" } as const;

/**
 * One tool's definition as listed and its pin.
 * @param props The tool and its server.
 * @returns The definition.
 */
export function ToolDefinition({ server, tool }: IToolDefinitionProps) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const mayApprove = granted.has(PERMISSIONS.approveServers);
  const approvals = useApprovals({ filter: { subject: [tool.id], status: ["pending"] } });
  const approval =
    tool.status === "changed" || tool.status === "pending_approval" ? approvals.data?.items[0] : undefined;
  return (
    <>
      {tool.status === "changed" ? (
        <ToolDefinitionChanged mayApprove={mayApprove} approval={approval} />
      ) : null}
      <DescriptionList items={definitionItemsOf(i18n, tool)} />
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

/** Says that the definition changed, with the way to its re-approval for approvers. */
function ToolDefinitionChanged({
  mayApprove,
  approval,
}: {
  readonly mayApprove: boolean;
  readonly approval: IApproval | undefined;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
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
  );
}

/** The tool's name, title, description, pin and listed hash. */
function definitionItemsOf(i18n: IConsoleI18n, tool: ITool): IDescriptionListItem[] {
  return [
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
  ];
}
