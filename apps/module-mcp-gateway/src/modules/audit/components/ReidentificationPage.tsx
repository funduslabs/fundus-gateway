import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Reidentification, RevealedReidentification } from "@fundusstack/mcp-gateway-sdk";
import {
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  useReidentification,
} from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Code,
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
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link as RouterLink, useParams } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { AuditBreadcrumb } from "./AuditBreadcrumb.tsx";
import { searchParamsOf } from "../../../services/auditSearch.ts";
import { reidentificationTone } from "./ReidentificationsPage.tsx";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/** The length of an approver's comment. */
const COMMENT_MAX = 1000;

/** `/mcp-gateway/audit/reidentifications/$reidentificationId`. */
export function ReidentificationRouteComponent() {
  const { reidentificationId = "" } = useParams({ strict: false });
  return <ReidentificationPage reidentificationId={reidentificationId} />;
}

/**
 * One request to learn who is behind a pseudonym: who asked, why and for
 * which calls; a second person approves or rejects it with a comment; the
 * requester reveals the identity once, in a view marked as re-identified.
 */
export function ReidentificationPage({ reidentificationId }: { readonly reidentificationId: string }) {
  const i18n = useI18n();
  const { tenant, principal } = usePlatform();
  return (
    <ConsolePage
      area={consoleAreas.audit}
      textKey="reidentifications"
      allPermissions={[permissions.reidentifyAudit]}
      title={<ReidentificationTitle reidentificationId={reidentificationId} />}
      description={i18n.t(`${DETAIL}.description`)}
      breadcrumb={
        <AuditBreadcrumb
          inReidentifications
          current={<ReidentificationTitle reidentificationId={reidentificationId} />}
        />
      }
    >
      {/* A revealed identity belongs to one request of one session: another one starts empty. */}
      <ReidentificationDetail
        key={`${tenant.id}:${principal.id}:${reidentificationId}`}
        reidentificationId={reidentificationId}
      />
    </ConsolePage>
  );
}

function ReidentificationTitle({ reidentificationId }: { readonly reidentificationId: string }) {
  const i18n = useI18n();
  const request = useReidentification(reidentificationId);
  if (request.data === undefined) return <>{i18n.t(`${DETAIL}.title`)}</>;
  return (
    <>
      {i18n.t(`${DETAIL}.titleOf`)} <Code>{request.data.pseudonym}</Code>
    </>
  );
}

function ReidentificationDetail({ reidentificationId }: { readonly reidentificationId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const request = useReidentification(reidentificationId);
  const [revealed, setRevealed] = useState<RevealedReidentification | undefined>(undefined);
  if (request.data === undefined) {
    if (request.isError) {
      const back = (
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.audit, "reidentifications")}>
            {i18n.t(`${DETAIL}.back`)}
          </RouterLink>
        </Button>
      );
      return isFundusError(request.error) && request.error.status === 404 ? (
        <EmptyState
          icon={<NavigationIcon name="inbox" />}
          title={i18n.t(`${DETAIL}.notFoundTitle`)}
          description={i18n.t(`${DETAIL}.notFoundDescription`)}
          actions={back}
        />
      ) : (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.loadFailedTitle`)} actions={back}>
          {i18n.t("pages.audit.loadFailedDescription")}
        </Alert>
      );
    }
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  return (
    <>
      {revealed === undefined ? (
        <Step request={request.data} onRevealed={setRevealed} />
      ) : (
        <RevealedIdentity revealed={revealed} />
      )}
      <RequestSection request={request.data} />
      <DecisionSection request={request.data} />
    </>
  );
}

/** Who asked, why, when, until when, and the calls the request cites. */
function RequestSection({ request }: { readonly request: Reidentification }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <PageSection title={i18n.t(`${DETAIL}.requestTitle`)}>
      <DescriptionList
        items={[
          {
            key: "status",
            term: i18n.t(`${DETAIL}.status`),
            details: (
              <Badge tone={reidentificationTone[request.status]}>
                {i18n.t(`pages.reidentifications.status.${request.status}`)}
              </Badge>
            ),
          },
          {
            key: "pseudonym",
            term: i18n.t(`${DETAIL}.pseudonym`),
            details: <Code>{request.pseudonym}</Code>,
          },
          {
            key: "requester",
            term: i18n.t(`${DETAIL}.requester`),
            details: <PrincipalName principal={request.requester} />,
          },
          { key: "reason", term: i18n.t(`${DETAIL}.reason`), details: request.reason },
          {
            key: "createdAt",
            term: i18n.t(`${DETAIL}.createdAt`),
            details: i18n.formatDate(request.createdAt, { dateStyle: "medium", timeStyle: "short" }),
          },
          ...(request.expiresAt === null
            ? []
            : [
                {
                  key: "expiresAt",
                  term: i18n.t(`${DETAIL}.expiresAt_${request.status === "approved" ? "reveal" : "decide"}`),
                  details: i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" }),
                },
              ]),
          {
            key: "records",
            term: i18n.t(`${DETAIL}.records`, { count: request.auditRecordIds.length }),
            details: (
              <>
                {request.auditRecordIds.map((id, index) => (
                  <span key={id}>
                    {index === 0 ? null : ", "}
                    <Link asChild>
                      <RouterLink
                        to={path(consoleAreas.audit)}
                        search={searchParamsOf({
                          range: "30d",
                          decision: "all",
                          principal: request.pseudonym,
                          record: id,
                        })}
                      >
                        <Code>{id}</Code>
                      </RouterLink>
                    </Link>
                  </span>
                ))}
              </>
            ),
          },
        ]}
      />
    </PageSection>
  );
}

/** The second person's decision with their comment. */
function DecisionSection({ request }: { readonly request: Reidentification }) {
  const i18n = useI18n();
  const decision = request.decision;
  if (decision === null) return null;
  return (
    <PageSection title={i18n.t(`${DETAIL}.decisionTitle`)}>
      <DescriptionList
        items={[
          {
            key: "outcome",
            term: i18n.t(`${DETAIL}.outcome`),
            details: i18n.t(`${DETAIL}.decided.${decision.outcome}`),
          },
          {
            key: "approver",
            term: i18n.t(`${DETAIL}.approver`),
            details: <PrincipalName principal={decision.approver} />,
          },
          ...(decision.comment === null
            ? []
            : [{ key: "comment", term: i18n.t(`${DETAIL}.comment`), details: decision.comment }]),
          {
            key: "decidedAt",
            term: i18n.t(`${DETAIL}.decidedAt`),
            details: i18n.formatDate(decision.decidedAt, { dateStyle: "medium", timeStyle: "short" }),
          },
        ]}
      />
    </PageSection>
  );
}

/** The message of a refused decision or reveal, naming the next step. */
function refusalKeyOf(error: unknown): string {
  const known = [
    "approver_is_requester",
    "approval_expired",
    "already_revealed",
    "not_requester",
    "reidentification_not_approved",
    "reidentification_restored",
    "reveal_window_closed",
    "subject_erased",
  ];
  if (!isFundusError(error)) return `${DETAIL}.error.unknown`;
  if (known.includes(error.code)) return `${DETAIL}.error.${error.code}`;
  if (error.status === 400) return `${DETAIL}.error.comment`;
  if (error.status === 403 || error.status === 404) return `${DETAIL}.error.forbidden`;
  if (error.status === 409) return `${DETAIL}.error.closed`;
  return `${DETAIL}.error.unknown`;
}

/**
 * After the reveal dialog: the focus goes to the reveal button, or, once
 * the identity is shown, to its heading.
 */
function focusAfterReveal(): void {
  const target =
    document.querySelector<HTMLElement>("[data-identity] h2") ??
    document.querySelector<HTMLElement>("[data-reveal]");
  if (target === null) return;
  if (target.tagName === "H2") target.setAttribute("tabindex", "-1");
  target.focus();
}

/** Gives the focus to the page's heading once the buttons a dialog came from are gone. */
function focusHeading(): void {
  const heading = document.querySelector("h1");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}

/**
 * What happens next, and the button for whoever takes it: the second
 * person decides a request, the requester reveals an approved one. Who
 * asked cannot decide (four eyes); nobody but the requester reveals.
 */
function Step({
  request,
  onRevealed,
}: {
  readonly request: Reidentification;
  readonly onRevealed: (revealed: RevealedReidentification) => void;
}) {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const mine = request.requester.id === principal.id;
  const expiresAt =
    request.expiresAt === null
      ? ""
      : i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" });
  if (request.status === "requested")
    return mine ? (
      <Alert tone="info" title={i18n.t(`${DETAIL}.waitingTitle`)}>
        {i18n.t(`${DETAIL}.waitingDescription`, { time: expiresAt })}
      </Alert>
    ) : (
      <Decide request={request} />
    );
  if (request.status === "approved")
    return mine ? (
      <Reveal request={request} onRevealed={onRevealed} />
    ) : (
      <Alert tone="info" title={i18n.t(`${DETAIL}.approvedTitle`)}>
        {i18n.t(`${DETAIL}.approvedDescription`, { time: expiresAt })}
      </Alert>
    );
  if (request.status === "rejected")
    return (
      <Alert tone="danger" title={i18n.t(`${DETAIL}.rejectedTitle`)}>
        {i18n.t(`${DETAIL}.rejectedDescription`)}
      </Alert>
    );
  if (request.status === "revealed")
    return (
      <Alert tone="success" title={i18n.t(`${DETAIL}.revealedTitle`)}>
        {i18n.t(`${DETAIL}.revealedDescription`, {
          time:
            request.revealedAt === null
              ? ""
              : i18n.formatDate(request.revealedAt, { dateStyle: "medium", timeStyle: "short" }),
        })}
      </Alert>
    );
  return (
    <Alert tone="neutral" title={i18n.t(`${DETAIL}.closedTitle`)}>
      {i18n.t(`${DETAIL}.closeReason.${request.closeReason ?? "expired"}`)}
    </Alert>
  );
}

/** Approve or reject, with the comment both need, as the second person. */
function Decide({ request }: { readonly request: Reidentification }) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<"approve" | "reject" | undefined>(undefined);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const decide = useMutation({
    mutationFn: ({ kind, reason }: { kind: "approve" | "reject"; reason: string }) =>
      kind === "approve"
        ? client.reidentifications.approve(request.id, { reason })
        : client.reidentifications.reject(request.id, { reason }),
    onSuccess: async (decided) => {
      setOutcome(undefined);
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "reidentifications", "get", decided.id), decided);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
      notifications.toast({ title: i18n.t(`${DETAIL}.decidedToast.${decided.status}`), tone: "success" });
    },
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") }),
  });
  const trimmed = comment.trim();
  const commentError = submitted && trimmed === "" ? i18n.t(`${DETAIL}.commentRequired`) : undefined;
  const open = (kind: "approve" | "reject") => {
    decide.reset();
    setComment("");
    setSubmitted(false);
    setOutcome(kind);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (outcome === undefined || trimmed === "") return;
    decide.mutate({ kind: outcome, reason: trimmed });
  };
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.t(`${DETAIL}.decideTitle`)}
        actions={
          <>
            <Button variant="primary" onClick={() => open("approve")}>
              {i18n.t(`${DETAIL}.approve`)}
            </Button>{" "}
            <Button variant="danger" onClick={() => open("reject")}>
              {i18n.t(`${DETAIL}.reject`)}
            </Button>
          </>
        }
      >
        {i18n.t(`${DETAIL}.decideDescription`)}
      </Alert>
      {decide.isError && outcome === undefined ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.failedTitle`)}>
          {i18n.t(refusalKeyOf(decide.error))}
        </Alert>
      ) : null}
      <Dialog
        open={outcome !== undefined}
        onOpenChange={(next) => {
          if (decide.isPending) return;
          if (!next) setOutcome(undefined);
        }}
      >
        <DialogContent
          closeLabel={i18n.t(`${DETAIL}.cancel`)}
          onCloseAutoFocus={(event) => {
            if (!decide.isSuccess) return;
            // After a decision the buttons are gone; the focus goes to the page's heading.
            event.preventDefault();
            focusHeading();
          }}
        >
          <form onSubmit={submit} noValidate>
            <DialogHeader>
              <DialogTitle>{i18n.t(`${DETAIL}.${outcome ?? "approve"}Title`)}</DialogTitle>
              <DialogDescription>{i18n.t(`${DETAIL}.${outcome ?? "approve"}Description`)}</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Field
                label={i18n.t(`${DETAIL}.comment`)}
                description={i18n.t(`${DETAIL}.commentDescription`)}
                error={commentError}
                required
              >
                <Textarea
                  value={comment}
                  maxLength={COMMENT_MAX}
                  onChange={(event) => setComment(event.target.value)}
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

/**
 * The requester's reveal of an approved request, after a confirmation that
 * says it is recorded and shown once. The answer is never cached: it lives
 * in the page until the requester leaves it.
 */
function Reveal({
  request,
  onRevealed,
}: {
  readonly request: Reidentification;
  readonly onRevealed: (revealed: RevealedReidentification) => void;
}) {
  const i18n = useI18n();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  // Not a mutation: TanStack's mutation cache would hold the identity for its subscribers.
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(undefined);
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
  const reveal = async () => {
    setPending(true);
    setError(undefined);
    try {
      const answer = await client.reidentifications.reveal(request.id);
      setConfirming(false);
      onRevealed(answer);
      // Only the request, never the identity, goes into the query cache.
      queryClient.setQueryData(
        mcpGatewayQueryKey(scope, "reidentifications", "get", answer.reidentification.id),
        answer.reidentification,
      );
      refresh();
    } catch (refused) {
      setConfirming(false);
      setError(refused);
      refresh();
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.t(`${DETAIL}.revealTitle`)}
        actions={
          <Button variant="primary" isLoading={pending} onClick={() => setConfirming(true)} data-reveal="">
            {i18n.t(`${DETAIL}.reveal`)}
          </Button>
        }
      >
        {i18n.t(`${DETAIL}.revealDescription`, {
          time:
            request.expiresAt === null
              ? ""
              : i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" }),
        })}
      </Alert>
      {error === undefined ? null : (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.revealFailedTitle`)}>
          {i18n.t(refusalKeyOf(error))}
        </Alert>
      )}
      <AlertDialog open={confirming} onOpenChange={(next) => (pending ? undefined : setConfirming(next))}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            // The dialog has no trigger Radix knows: back to the button, or to the identity once revealed.
            event.preventDefault();
            focusAfterReveal();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{i18n.t(`${DETAIL}.revealConfirmTitle`)}</AlertDialogTitle>
            <AlertDialogDescription>{i18n.t(`${DETAIL}.revealConfirmDescription`)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{i18n.t(`${DETAIL}.cancel`)}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                // The dialog stays open until the answer arrives.
                event.preventDefault();
                void reveal();
              }}
              disabled={pending}
            >
              {i18n.t(`${DETAIL}.revealConfirm`)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * The identity behind the pseudonym, for the cited calls only, marked as a
 * re-identified view that was recorded and is shown this once.
 */
function RevealedIdentity({ revealed }: { readonly revealed: RevealedReidentification }) {
  const i18n = useI18n();
  const { identity, reidentification } = revealed;
  return (
    <PageSection
      data-identity=""
      title={i18n.t(`${DETAIL}.identityTitle`)}
      description={i18n.t(`${DETAIL}.identityDescription`, { count: reidentification.auditRecordIds.length })}
    >
      <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.reidentifiedTitle`)}>
        {i18n.t(`${DETAIL}.reidentifiedDescription`, { pseudonym: reidentification.pseudonym })}
      </Alert>
      <DescriptionList
        items={[
          {
            key: "name",
            term: i18n.t(`${DETAIL}.identityName`),
            details:
              identity.displayName === null ? (
                <Text tone="muted">{i18n.t(`${DETAIL}.identityNameUnknown`)}</Text>
              ) : (
                identity.displayName
              ),
          },
          {
            key: "userId",
            term: i18n.t(`${DETAIL}.identityUserId`),
            details: <Code>{identity.userId}</Code>,
          },
          ...identity.clients.map((client) => ({
            key: client.auditRecordId,
            term: (
              <>
                {i18n.t(`${DETAIL}.identityClient`)} <Code>{client.auditRecordId}</Code>
              </>
            ),
            details:
              client.clientName ??
              (client.clientId === null ? (
                <Text tone="muted">{i18n.t(`${DETAIL}.identityClientUnknown`)}</Text>
              ) : (
                <Code>{client.clientId}</Code>
              )),
          })),
        ]}
      />
    </PageSection>
  );
}
