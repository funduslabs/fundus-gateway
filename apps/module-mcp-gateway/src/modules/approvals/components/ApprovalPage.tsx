import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Approval } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useApproval, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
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
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Field,
  Link,
  NavigationIcon,
  PageSection,
  Spinner,
  Text,
  Textarea,
  Timeline,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link as RouterLink, useParams } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { ApprovalsBreadcrumb } from "./ApprovalsBreadcrumb.tsx";
import { approvalKindOf, ApprovalSubject } from "./ApprovalSubject.tsx";
import { DefinitionDiff } from "./DefinitionDiff.tsx";
import { definitionChanges } from "../services/definitionDiff.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

type ServerSnapshot = Extract<Approval["snapshot"], { url: string }>;
type ToolSnapshot = Extract<Approval["snapshot"], { tool: unknown }>;

/** `/mcp-gateway/approvals/$approvalId`. */
export function ApprovalRouteComponent() {
  const { approvalId = "" } = useParams({ strict: false });
  return <ApprovalPage approvalId={approvalId} />;
}

/**
 * One approval request: what is to be approved, exactly as it was when the
 * request was opened (a server's URL, credential mode and tool
 * definitions, or the diff of a changed definition), who asked and why,
 * and the decisions. Approvers approve or reject it here, with a reason.
 */
export function ApprovalPage({ approvalId }: { readonly approvalId: string }) {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.approvals}
      textKey="approvals"
      title={<ApprovalTitle approvalId={approvalId} />}
      description={i18n.t(`${DETAIL}.description`)}
      breadcrumb={<ApprovalsBreadcrumb current={<ApprovalTitle approvalId={approvalId} />} />}
    >
      <ApprovalDetail approvalId={approvalId} />
    </ConsolePage>
  );
}

/** "Approve the server Jira", once the request is read. */
function ApprovalTitle({ approvalId }: { readonly approvalId: string }) {
  const i18n = useI18n();
  const approval = useApproval(approvalId);
  if (approval.data === undefined) return <>{i18n.t(`${DETAIL}.title`)}</>;
  return (
    <>
      {i18n.t(`pages.approvals.kind.${approvalKindOf(approval.data)}`)}{" "}
      <ApprovalSubject approval={approval.data} />
    </>
  );
}

function ApprovalDetail({ approvalId }: { readonly approvalId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const approval = useApproval(approvalId);
  if (approval.data === undefined) {
    if (approval.isError) {
      const back = (
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.approvals)}>{i18n.t(`${DETAIL}.back`)}</RouterLink>
        </Button>
      );
      return isFundusError(approval.error) && approval.error.status === 404 ? (
        <EmptyState
          icon={<NavigationIcon name="inbox" />}
          title={i18n.t(`${DETAIL}.notFoundTitle`)}
          description={i18n.t(`${DETAIL}.notFoundDescription`)}
          actions={back}
        />
      ) : (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.loadFailedTitle`)} actions={back}>
          {i18n.t("pages.approvals.loadFailedDescription")}
        </Alert>
      );
    }
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  const snapshot = approval.data.snapshot;
  return (
    <>
      <Decision approval={approval.data} />
      <RequestSection approval={approval.data} />
      {"tool" in snapshot ? (
        <ToolChangeSection snapshot={snapshot} />
      ) : (
        <ServerSnapshotSection snapshot={snapshot} />
      )}
      <HistorySection approval={approval.data} />
    </>
  );
}

/** Who asked, why, when, and what the approver should look at twice. */
function RequestSection({ approval }: { readonly approval: Approval }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const serverId = "tool" in approval.snapshot ? approval.snapshot.serverId : approval.subject.id;
  return (
    <PageSection title={i18n.t(`${DETAIL}.requestTitle`)}>
      {approval.warnings.map((warning) => (
        <Alert key={warning} tone="warning" title={i18n.t(`pages.approvals.warning.${warning}`)}>
          {i18n.t(`${DETAIL}.warningDescription.${warning}`)}
        </Alert>
      ))}
      <DescriptionList
        items={[
          {
            key: "status",
            term: i18n.t(`${DETAIL}.status`),
            details: i18n.t(`pages.approvals.status.${approval.status}`),
          },
          {
            key: "requester",
            term: i18n.t(`${DETAIL}.requester`),
            details: <PrincipalName principal={approval.requester} />,
          },
          { key: "reason", term: i18n.t(`${DETAIL}.reason`), details: approval.reason },
          {
            key: "createdAt",
            term: i18n.t(`${DETAIL}.createdAt`),
            details: i18n.formatDate(approval.createdAt, { dateStyle: "medium", timeStyle: "short" }),
          },
          {
            key: "server",
            term: i18n.t(`${DETAIL}.server`),
            details: (
              <Link asChild>
                <RouterLink to={path(consoleAreas.servers, serverId)}>
                  {i18n.t(`${DETAIL}.openServer`)}
                </RouterLink>
              </Link>
            ),
          },
        ]}
      />
    </PageSection>
  );
}

/** A server's request: its URL, credential mode and each tool's definition, as approving pins them. */
function ServerSnapshotSection({ snapshot }: { readonly snapshot: ServerSnapshot }) {
  const i18n = useI18n();
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.snapshotTitle`)}
      description={i18n.t(`${DETAIL}.snapshotDescription`, { count: snapshot.tools.length })}
    >
      <DescriptionList
        items={[
          { key: "url", term: i18n.t(`${DETAIL}.url`), details: <Code>{snapshot.url}</Code> },
          {
            key: "credentialMode",
            term: i18n.t(`${DETAIL}.credentialMode`),
            details: i18n.t(`pages.servers.credentialMode.${snapshot.credentialMode}`),
          },
        ]}
      />
      {snapshot.tools.length === 0 ? (
        <Text tone="muted">{i18n.t(`${DETAIL}.noTools`)}</Text>
      ) : (
        <Accordion type="multiple">
          {snapshot.tools.map((tool) => {
            const description = tool.definition?.["description"];
            return (
              <AccordionItem key={tool.id} value={tool.id}>
                <AccordionTrigger>
                  <Code>{tool.exposedName}</Code>
                </AccordionTrigger>
                <AccordionContent>
                  <Text>
                    {typeof description === "string" ? description : i18n.t(`${DETAIL}.noDescription`)}
                  </Text>
                  {tool.definition === null ? (
                    <Text tone="muted">{i18n.t(`${DETAIL}.noDefinition`)}</Text>
                  ) : (
                    <CodeBlock code={JSON.stringify(tool.definition, null, 2)} />
                  )}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}
    </PageSection>
  );
}

/** A tool's request: the readable diff of its definition against the pinned one. */
function ToolChangeSection({ snapshot }: { readonly snapshot: ToolSnapshot }) {
  const i18n = useI18n();
  const changes = definitionChanges(
    snapshot.previous?.definition ?? null,
    snapshot.current.definition,
    snapshot.changedFields,
  );
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.diffTitle.${snapshot.change}`)}
      description={i18n.t(`${DETAIL}.diffDescription.${snapshot.change}`, {
        tool: snapshot.tool.exposedName,
      })}
    >
      {snapshot.change === "changed" && snapshot.changedFields.length === 0 ? (
        <Text tone="muted">{i18n.t(`${DETAIL}.noChangedFields`)}</Text>
      ) : (
        <DefinitionDiff changes={changes} />
      )}
      <DescriptionList
        items={[
          ...(snapshot.previous === null
            ? []
            : [
                {
                  key: "previous",
                  term: i18n.t(`${DETAIL}.previousHash`),
                  details: <Code>{snapshot.previous.definitionHash.slice(0, 12)}</Code>,
                },
              ]),
          {
            key: "current",
            term: i18n.t(`${DETAIL}.currentHash`),
            details: <Code>{snapshot.current.definitionHash.slice(0, 12)}</Code>,
          },
        ]}
      />
    </PageSection>
  );
}

/** The decisions and how the request closed. */
function HistorySection({ approval }: { readonly approval: Approval }) {
  const i18n = useI18n();
  if (approval.decisions.length === 0 && approval.closedAt === null) return null;
  return (
    <PageSection title={i18n.t(`${DETAIL}.historyTitle`)}>
      <Timeline
        items={[
          ...approval.decisions.map((decision, index) => ({
            id: String(index),
            title: (
              <>
                {i18n.t(`${DETAIL}.decision.${decision.outcome}`)}{" "}
                <PrincipalName principal={decision.approver} />
              </>
            ),
            description: decision.reason ?? undefined,
            dateTime: decision.decidedAt,
            time: i18n.formatRelativeTime(decision.decidedAt),
            tone: decision.outcome === "approved" ? ("success" as const) : ("danger" as const),
          })),
          ...((approval.status === "withdrawn" || approval.status === "expired") && approval.closedAt !== null
            ? [
                {
                  id: "closed",
                  title: i18n.t(`pages.servers.activity.closed.${approval.status}`),
                  description: approval.withdrawalReason ?? undefined,
                  dateTime: approval.closedAt,
                  time: i18n.formatRelativeTime(approval.closedAt),
                  tone: "warning" as const,
                },
              ]
            : []),
        ]}
      />
    </PageSection>
  );
}

/**
 * Gives the focus back after the decision dialog closed: to the button that
 * opened it, or, once a decision removed the buttons, to the page's heading.
 */
function focusAfterDialog(opener: HTMLButtonElement | null): void {
  if (opener?.isConnected === true) {
    opener.focus();
    return;
  }
  const heading = document.querySelector("h1");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}

/** The message of a refused decision, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (!isFundusError(error)) return `${DETAIL}.errorUnknown`;
  if (
    error.code === "approval_closed" ||
    error.code === "approval_already_decided" ||
    error.code === "approval_expired" ||
    error.code === "approver_is_requester" ||
    error.code === "tool_schema_too_large"
  )
    return `${DETAIL}.error.${error.code}`;
  if (error.status === 400) return `${DETAIL}.errorReason`;
  if (error.status === 403 || error.status === 404) return `${DETAIL}.errorForbidden`;
  return `${DETAIL}.errorUnknown`;
}

/**
 * Approve or reject, for approvers, while the request is pending. Where
 * the request's policy keeps the requester from deciding, or the request
 * is closed, it says who decides or what happened instead.
 */
function Decision({ approval }: { readonly approval: Approval }) {
  const i18n = useI18n();
  const { notifications, permissions: granted, principal } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const path = useConsolePath();
  const [outcome, setOutcome] = useState<"approve" | "reject" | undefined>(undefined);
  // The button that opened the dialog, which gets the focus back when it closes (Radix restores it only to a trigger).
  const opener = useRef<HTMLButtonElement | null>(null);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const decide = useMutation({
    mutationFn: ({ kind, text }: { kind: "approve" | "reject"; text: string }) =>
      kind === "approve"
        ? client.approvals.approve(approval.id, text === "" ? {} : { reason: text })
        : client.approvals.reject(approval.id, { reason: text }),
    onSuccess: async (decided) => {
      setOutcome(undefined);
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "approvals", "get", decided.id), decided);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope) });
      notifications.toast({ title: i18n.t(`${DETAIL}.decided.${decided.status}`), tone: "success" });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "approvals") }),
  });

  if (approval.status !== "pending") {
    const serverId = "tool" in approval.snapshot ? approval.snapshot.serverId : approval.subject.id;
    return (
      <Alert
        tone={approval.status === "approved" ? "success" : approval.status === "rejected" ? "danger" : "info"}
        title={i18n.t(`${DETAIL}.closedTitle.${approval.status}`)}
        actions={
          <Button asChild variant="secondary">
            <RouterLink to={path(consoleAreas.servers, serverId)}>
              {i18n.t(`${DETAIL}.openServer`)}
            </RouterLink>
          </Button>
        }
      >
        {i18n.t(`${DETAIL}.closedDescription.${approval.status}`)}
      </Alert>
    );
  }
  if (!granted.has(permissions.approveServers)) {
    return (
      <Alert tone="info" title={i18n.t(`${DETAIL}.waitingTitle`)}>
        {i18n.t(`${DETAIL}.waitingDescription`)}
      </Alert>
    );
  }
  if (approval.policy.separation === "four_eyes" && approval.requester.id === principal.id) {
    return (
      <Alert tone="info" title={i18n.t(`${DETAIL}.fourEyesTitle`)}>
        {i18n.t(`${DETAIL}.fourEyesDescription`)}
      </Alert>
    );
  }
  const reasonRequired =
    outcome === "reject"
      ? approval.policy.decisionReason !== "optional"
      : approval.policy.decisionReason === "always";
  const reasonError =
    submitted && reasonRequired && reason.trim() === "" ? i18n.t(`${DETAIL}.reasonRequired`) : undefined;
  const open = (kind: "approve" | "reject", button: HTMLButtonElement) => {
    opener.current = button;
    decide.reset();
    setReason("");
    setSubmitted(false);
    setOutcome(kind);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (outcome === undefined || (reasonRequired && reason.trim() === "")) return;
    decide.mutate({ kind: outcome, text: reason.trim() });
  };
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.t(`${DETAIL}.pendingTitle`)}
        actions={
          <>
            <Button variant="primary" onClick={(event) => open("approve", event.currentTarget)}>
              {i18n.t(`${DETAIL}.approve`)}
            </Button>{" "}
            <Button variant="danger" onClick={(event) => open("reject", event.currentTarget)}>
              {i18n.t(`${DETAIL}.reject`)}
            </Button>
          </>
        }
      >
        {i18n.t(`${DETAIL}.pendingDescription.${approvalKindOf(approval)}`)}
      </Alert>
      {decide.isError && outcome === undefined ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.failedTitle`)}>
          {i18n.t(refusalKeyOf(decide.error))}
        </Alert>
      ) : null}
      <Dialog
        open={outcome !== undefined}
        onOpenChange={(next) => {
          // While the request runs the dialog stays as it is.
          if (decide.isPending) return;
          if (!next) setOutcome(undefined);
        }}
      >
        <DialogContent
          closeLabel={i18n.t(`${DETAIL}.close`)}
          onCloseAutoFocus={(event) => {
            // After a decision the buttons are gone; then the focus goes to the page's heading.
            event.preventDefault();
            focusAfterDialog(opener.current);
          }}
        >
          <form onSubmit={submit} noValidate>
            <DialogHeader>
              <DialogTitle>{i18n.t(`${DETAIL}.${outcome ?? "approve"}Title`)}</DialogTitle>
              <DialogDescription>
                {i18n.t(`${DETAIL}.${outcome ?? "approve"}Description.${approvalKindOf(approval)}`)}
              </DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Field
                label={i18n.t(`${DETAIL}.decisionReason`)}
                description={i18n.t(
                  reasonRequired ? `${DETAIL}.reasonRequiredHint` : `${DETAIL}.reasonOptionalHint`,
                )}
                error={reasonError}
                required={reasonRequired}
              >
                <Textarea
                  value={reason}
                  maxLength={1000}
                  onChange={(event) => setReason(event.target.value)}
                />
              </Field>
              {decide.isError ? (
                <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.failedTitle`)}>
                  {i18n.t(refusalKeyOf(decide.error))}
                </Alert>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" disabled={decide.isPending} onClick={() => setOutcome(undefined)}>
                {i18n.t(`${DETAIL}.cancel`)}
              </Button>
              <Button
                type="submit"
                variant={outcome === "reject" ? "danger" : "primary"}
                isLoading={decide.isPending}
              >
                {i18n.t(`${DETAIL}.${outcome ?? "approve"}Confirm`)}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
