import { Code } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalSubjectProps } from "../interfaces/IApprovalSubjectProps.ts";

/**
 * What a request asks to approve: a server by name, or a tool by the name clients see.
 * @param props The request whose subject is named.
 * @returns The name of the subject.
 */
export function ApprovalSubject({ approval }: IApprovalSubjectProps): ReactElement {
  const i18n = useI18n();
  const servers = useAllServers();
  if ("tool" in approval.snapshot) return <Code>{approval.snapshot.tool.exposedName}</Code>;
  // "Removed" only once the servers are read and it is not among them; until then its id.
  if (servers.data === undefined) return <Code>{approval.subject.id}</Code>;
  const server = servers.data.find((candidate) => candidate.id === approval.subject.id);
  return <>{server?.name ?? i18n.fixed("pages.approvals.serverRemoved")}</>;
}
