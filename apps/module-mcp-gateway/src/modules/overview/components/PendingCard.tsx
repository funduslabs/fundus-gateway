import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { usePendingOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Text } from "@fundusstack/ui";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { OpenButton } from "./AuditLink.tsx";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.overview.pending`. */
const PENDING = `${OVERVIEW}.pending`;

/**
 * "What is waiting for me?": the approval requests and the
 * re-identifications of others the viewer may decide
 * (`GET /v1/overview/pending`), each part with the way to its inbox. A
 * part the gateway answers with `null`, or one the viewer's current
 * permissions do not cover (a cached answer from before a role changed),
 * is left out; who asked is shown only in the inboxes.
 */
export function PendingCard() {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const pending = usePendingOverview();
  const approvals = granted.has(permissions.approveServers) ? (pending.data?.approvals ?? null) : null;
  const reidentifications =
    granted.has(permissions.readAudit) && granted.has(permissions.reidentifyAudit)
      ? (pending.data?.reidentifications ?? null)
      : null;
  const asked = (createdAt: string | null) => (createdAt === null ? "" : i18n.formatRelativeTime(createdAt));
  return (
    <QuestionCard
      textKey="pending"
      answer={pending}
      actions={
        <>
          {approvals !== null ? (
            <OpenButton to={path(consoleAreas.approvals)}>{i18n.t(`${PENDING}.openApprovals`)}</OpenButton>
          ) : null}
          {reidentifications !== null ? (
            <>
              {" "}
              <OpenButton to={path(consoleAreas.audit, "reidentifications")}>
                {i18n.t(`${PENDING}.openReidentifications`)}
              </OpenButton>
            </>
          ) : null}
        </>
      }
    >
      {approvals === null ? null : approvals.servers.count + approvals.tools.count === 0 ? (
        <Text>{i18n.t(`${PENDING}.approvalsNone`)}</Text>
      ) : (
        <Text weight="medium">
          {i18n.t(`${PENDING}.approvals`, {
            servers: i18n.t(`${PENDING}.serverApprovals`, { count: approvals.servers.count }),
            tools: i18n.t(`${PENDING}.toolApprovals`, { count: approvals.tools.count }),
            when: asked(
              [approvals.servers.oldestCreatedAt, approvals.tools.oldestCreatedAt]
                .filter((createdAt) => createdAt !== null)
                .toSorted()[0] ?? null,
            ),
          })}
        </Text>
      )}
      {reidentifications === null ? null : reidentifications.count === 0 ? (
        <Text>{i18n.t(`${PENDING}.reidentificationsNone`)}</Text>
      ) : (
        <Text weight="medium">
          {i18n.t(`${PENDING}.reidentifications`, {
            count: reidentifications.count,
            when: asked(reidentifications.oldestCreatedAt),
          })}
        </Text>
      )}
    </QuestionCard>
  );
}
