import type { Approval } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@funduslabs/module-sdk";
import { Code } from "@funduslabs/ui";
import { useAllServers } from "../virtualServers/useServerDirectory.ts";

/** What a request asks to approve: a server by name, or a tool by the name clients see. */
export function ApprovalSubject({ approval }: { readonly approval: Approval }) {
  const { i18n } = usePlatform();
  const servers = useAllServers();
  if ("tool" in approval.snapshot) return <Code>{approval.snapshot.tool.exposedName}</Code>;
  // "Removed" only once the servers are read and it is not among them; until then its id.
  if (servers.data === undefined) return <Code>{approval.subject.id}</Code>;
  const server = servers.data.find((candidate) => candidate.id === approval.subject.id);
  return <>{server?.name ?? i18n.t("pages.approvals.serverRemoved")}</>;
}

/** The kind of a request: a server, a changed definition or a new tool. */
export function approvalKindOf(approval: Approval): "server" | "changed" | "added" {
  if (!("tool" in approval.snapshot)) return "server";
  return approval.snapshot.change;
}
