import { isFundusError } from "../../console/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Permission, Server, Tool } from "@fundusstack/mcp-gateway-sdk";
import { useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  Link,
  StatusIndicator,
  Text,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link as RouterLink } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { PrincipalName } from "../../console/PrincipalName.tsx";
import { useConsolePath } from "../../console/useConsolePath.ts";
import { refetchAccess } from "./accessData.ts";
import { type ConsoleI18n, useI18n } from "../../console/i18n.tsx";

/** Texts of `pages.access.grants`. */
const GRANTS = "pages.access.grants";

export interface GrantsTableProps {
  readonly grants: readonly Permission[];
  /** The caption of the table. */
  readonly caption: string;
  /** The tools the grants may name, to show them by name. */
  readonly tools: readonly Pick<Tool, "id" | "exposedName">[];
  /** With servers, a column names each grant's server and links to who has access to it. */
  readonly servers?: readonly Pick<Server, "id" | "name">[] | undefined;
  readonly isLoading?: boolean;
  /** Shown when there is no grant. */
  readonly empty: string;
}

/** Grants with who holds them, what and on what, since when, and revoke for people who manage servers. */
export function GrantsTable({ grants, caption, tools, servers, isLoading = false, empty }: GrantsTableProps) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const mayManage = granted.has(permissions.manageServers);
  return (
    <DataTable
      columns={grantColumns({ i18n, path, tools, servers, mayManage })}
      rows={[...grants]}
      getRowId={(row) => row.id}
      caption={caption}
      isLoading={isLoading}
      emptyState={<Text tone="muted">{empty}</Text>}
    />
  );
}

function grantColumns({
  i18n,
  path,
  tools,
  servers,
  mayManage,
}: {
  readonly i18n: ConsoleI18n;
  readonly path: ReturnType<typeof useConsolePath>;
  readonly tools: GrantsTableProps["tools"];
  readonly servers: GrantsTableProps["servers"];
  readonly mayManage: boolean;
}): IDataTableColumn<Permission>[] {
  const toolName = (id: string) => tools.find((tool) => tool.id === id)?.exposedName ?? id;
  return [
    {
      id: "subject",
      header: i18n.t(`${GRANTS}.columnSubject`),
      cell: (row) => (
        <>
          <PrincipalName principal={row.subject} />
          {row.subject.type === "team" && row.subject.includeSubteams === true ? (
            <Text tone="muted"> {i18n.t(`${GRANTS}.withSubteams`)}</Text>
          ) : null}
        </>
      ),
    },
    ...(servers === undefined
      ? []
      : [
          {
            id: "server",
            header: i18n.t(`${GRANTS}.columnServer`),
            cell: (row: Permission) => (
              <Link asChild>
                <RouterLink to={path(consoleAreas.access, "servers", row.serverId)}>
                  {servers.find((server) => server.id === row.serverId)?.name ?? row.serverId}
                </RouterLink>
              </Link>
            ),
          },
        ]),
    {
      id: "on",
      header: i18n.t(`${GRANTS}.columnOn`),
      cell: (row) =>
        row.toolId === null ? (
          i18n.t(`${GRANTS}.wholeServer`, { access: i18n.t(`pages.access.accessKind.${row.access}`) })
        ) : (
          <Code>{toolName(row.toolId)}</Code>
        ),
    },
    {
      id: "createdAt",
      header: i18n.t(`${GRANTS}.columnSince`),
      cell: (row) =>
        row.status === "revoking" ? (
          <StatusIndicator tone="warning">{i18n.t(`${GRANTS}.revoking`)}</StatusIndicator>
        ) : (
          <time dateTime={row.createdAt}>{i18n.formatRelativeTime(row.createdAt)}</time>
        ),
    },
    ...(mayManage
      ? [
          {
            id: "actions",
            header: i18n.t(`${GRANTS}.columnActions`),
            cell: (row: Permission) => (
              <RevokeGrant grant={row} toolName={row.toolId && toolName(row.toolId)} />
            ),
          },
        ]
      : []),
  ];
}

/** The message of a refused revocation, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.code === "relationships_not_applied") return `${GRANTS}.errorNotApplied`;
  if (isFundusError(error) && error.status === 412) return `${GRANTS}.errorChanged`;
  if (isFundusError(error) && error.status === 404) return `${GRANTS}.errorGone`;
  return `${GRANTS}.errorUnknown`;
}

/**
 * Revokes a grant after a confirmation that names who loses what. It reads
 * the grant's current `ETag` first, so a grant left `revoking` is revoked
 * again with it.
 */
function RevokeGrant({ grant, toolName }: { readonly grant: Permission; readonly toolName: string | null }) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const revoke = useMutation({
    mutationFn: async () => {
      const current = await client.permissions.get(grant.id);
      await client.permissions.delete(grant.id, { ifMatch: current.etag });
    },
    onSuccess: async () => {
      setOpen(false);
      notifications.toast({ title: i18n.t(`${GRANTS}.revoked`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    onError: () => void refetchAccess(queryClient, scope),
  });
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (revoke.isPending) return;
        revoke.reset();
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="secondary" size="sm">
          {i18n.t(`${GRANTS}.revoke`)}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{i18n.t(`${GRANTS}.revokeTitle`)}</AlertDialogTitle>
          <AlertDialogDescription>
            <PrincipalName principal={grant.subject} />{" "}
            {toolName === null
              ? i18n.t(`${GRANTS}.revokeServer`, {
                  access: i18n.t(`pages.access.accessKind.${grant.access}`),
                })
              : i18n.t(`${GRANTS}.revokeTool`, { tool: toolName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {revoke.isError ? (
          <Alert tone="danger" role="alert" title={i18n.t(`${GRANTS}.revokeFailedTitle`)}>
            {i18n.t(refusalKeyOf(revoke.error))}
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={revoke.isPending}>{i18n.t(`${GRANTS}.cancel`)}</AlertDialogCancel>
          <Button variant="danger" isLoading={revoke.isPending} onClick={() => revoke.mutate()}>
            {i18n.t(`${GRANTS}.revokeConfirm`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
