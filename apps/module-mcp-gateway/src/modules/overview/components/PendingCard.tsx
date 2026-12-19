import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IPendingOverview } from "@fundusstack/mcp-gateway-sdk";
import { usePendingOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Text } from "@fundusstack/ui";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import { OpenButton } from "./OpenButton.tsx";
import { QuestionCard } from "./QuestionCard.tsx";

/** Texts of `pages.overview.pending`. */
const PENDING = `${OVERVIEW}.pending`;

/** The approval requests that wait, or `null` where the viewer may not decide them. */
type Approvals = IPendingOverview["approvals"];

/** The re-identifications that wait, or `null` where the viewer may not decide them. */
type Reidentifications = IPendingOverview["reidentifications"];

/**
 * "What is waiting for me?": the approval requests and the
 * re-identifications of others the viewer may decide
 * (`GET /v1/overview/pending`), each part with the way to its inbox. A
 * part the gateway answers with `null`, or one the viewer's current
 * permissions do not cover (a cached answer from before a role changed),
 * is left out; who asked is shown only in the inboxes.
 * @returns The card.
 */
export function PendingCard() {
  const { permissions: granted } = usePlatform();
  const pending = usePendingOverview();
  const approvals = granted.has(PERMISSIONS.approveServers) ? (pending.data?.approvals ?? null) : null;
  const reidentifications =
    granted.has(PERMISSIONS.readAudit) && granted.has(PERMISSIONS.reidentifyAudit)
      ? (pending.data?.reidentifications ?? null)
      : null;
  return (
    <QuestionCard
      textKey="pending"
      answer={pending}
      actions={<PendingCardActions approvals={approvals} reidentifications={reidentifications} />}
    >
      <PendingCardApprovals approvals={approvals} />
      <PendingCardReidentifications reidentifications={reidentifications} />
    </QuestionCard>
  );
}

/** The ways to the inboxes of the parts the card shows. */
function PendingCardActions({
  approvals,
  reidentifications,
}: {
  readonly approvals: Approvals;
  readonly reidentifications: Reidentifications;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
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
  );
}

/** When a request was asked, relative to now; empty without one. */
function askedOf(i18n: IConsoleI18n, createdAt: string | null): string {
  return createdAt === null ? "" : i18n.formatRelativeTime(createdAt);
}

/** The approval requests that wait, or nothing where the viewer may not decide them. */
function PendingCardApprovals({ approvals }: { readonly approvals: Approvals }) {
  const i18n = useI18n();
  if (approvals === null) return null;
  if (approvals.servers.count + approvals.tools.count === 0)
    return <Text>{i18n.t(`${PENDING}.approvalsNone`)}</Text>;
  return (
    <Text weight="medium">
      {i18n.t(`${PENDING}.approvals`, {
        servers: i18n.t(`${PENDING}.serverApprovals`, { count: approvals.servers.count }),
        tools: i18n.t(`${PENDING}.toolApprovals`, { count: approvals.tools.count }),
        when: askedOf(
          i18n,
          [approvals.servers.oldestCreatedAt, approvals.tools.oldestCreatedAt]
            .filter((createdAt) => createdAt !== null)
            .toSorted()[0] ?? null,
        ),
      })}
    </Text>
  );
}

/** The re-identifications that wait, or nothing where the viewer may not decide them. */
function PendingCardReidentifications({
  reidentifications,
}: {
  readonly reidentifications: Reidentifications;
}) {
  const i18n = useI18n();
  if (reidentifications === null) return null;
  if (reidentifications.count === 0) return <Text>{i18n.t(`${PENDING}.reidentificationsNone`)}</Text>;
  return (
    <Text weight="medium">
      {i18n.t(`${PENDING}.reidentifications`, {
        count: reidentifications.count,
        when: askedOf(i18n, reidentifications.oldestCreatedAt),
      })}
    </Text>
  );
}
