import { Alert, Button, Spinner } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { INextStepToolsProps } from "../interfaces/INextStepToolsProps.ts";
import type { ReactElement } from "react";

/** Texts of `pages.servers.detail.next`. */
const NEXT = "pages.servers.detail.next";

/**
 * The next step of an approved server: the tools whose definitions wait
 * for an approver, or what to do with its tools once every one is approved.
 * @param props The query of its tools, and what the session may do.
 * @returns The next step, or a spinner while the tools are read.
 */
export function NextStepTools({ tools, canApprove, canManage }: INextStepToolsProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  // Changed definitions and tools added since the approval both wait for an approver.
  const waiting = (tools.data ?? []).filter(
    (tool) => tool.status === "changed" || tool.status === "pending_approval",
  ).length;
  // No all-clear before every tool's definition is known to be approved.
  if (tools.isError) return <NextStepToolsUnknown onRetry={() => void tools.refetch()} />;
  if (tools.data === undefined) return <Spinner label={i18n.t("pages.servers.tools.loading")} />;
  if (waiting > 0) {
    return (
      <Alert
        tone="warning"
        title={i18n.t(`${NEXT}.changedTitle`, { count: waiting })}
        actions={
          canApprove ? (
            <Button asChild variant="primary">
              <Link to={path(consoleAreas.approvals)}>{i18n.fixed(`${NEXT}.changedAction`)}</Link>
            </Button>
          ) : undefined
        }
      >
        {i18n.fixed(`${NEXT}.${canApprove ? "changedApprover" : "changedDescription"}`)}
      </Alert>
    );
  }
  return <NextStepToolsApproved canManage={canManage} />;
}

/** That whether every tool is available cannot be checked, with the way to check again. */
function NextStepToolsUnknown({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="warning"
      role="alert"
      title={i18n.fixed(`${NEXT}.toolsUnknownTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.servers.retry")}
        </Button>
      }
    >
      {i18n.fixed(`${NEXT}.toolsUnknownDescription`)}
    </Alert>
  );
}

/** That the tools are available, with the way to a new virtual server for managers. */
function NextStepToolsApproved({ canManage }: { readonly canManage: boolean }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Alert
      tone="success"
      title={i18n.fixed(`${NEXT}.approvedTitle`)}
      actions={
        canManage ? (
          <Button asChild variant="secondary">
            <Link to={path(consoleAreas.virtualServers, "new")}>{i18n.fixed(`${NEXT}.approvedAction`)}</Link>
          </Button>
        ) : undefined
      }
    >
      {i18n.fixed(`${NEXT}.approvedDescription`)}
    </Alert>
  );
}
