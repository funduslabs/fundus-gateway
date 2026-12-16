import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { RecommendedPermission, RecommendedPermissionGrant, Server } from "@fundusstack/mcp-gateway-sdk";
import {
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  useRecommendedPermissions,
} from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  PageSection,
  Switch,
  Text,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { type Subject, SubjectPicker } from "../../../components/SubjectPicker.tsx";
import { refetchAccess } from "../../../hooks/accessData.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.access.recommended`. */
const RECOMMENDED = "pages.access.recommended";

/**
 * The permissions the server's catalog template recommends, resolved
 * against its tools, each applied to a team or user chosen here
 * (`mcp-gateway.manage_servers`). Nothing shows for a server without a
 * template or without recommendations.
 */
export function RecommendedPermissionsSection({ server }: { readonly server: Server }) {
  const { permissions: granted } = usePlatform();
  if (server.template === null || !granted.has(permissions.manageServers)) return null;
  return <Recommendations server={server} />;
}

function Recommendations({ server }: { readonly server: Server }) {
  const i18n = useI18n();
  const recommended = useRecommendedPermissions(server.id);
  if (recommended.data === undefined || recommended.data.items.length === 0) return null;
  const etag = recommended.data.etag;
  return (
    <PageSection title={i18n.t(`${RECOMMENDED}.title`)} description={i18n.t(`${RECOMMENDED}.description`)}>
      {recommended.data.items.map((recommendation) => (
        <Recommendation key={recommendation.id} server={server} recommendation={recommendation} etag={etag} />
      ))}
    </PageSection>
  );
}

/** The message of a refused application, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.status === 412) return `${RECOMMENDED}.errorChanged`;
  if (isFundusError(error) && error.code === "grantee_unknown") return `${RECOMMENDED}.errorGrantee`;
  if (isFundusError(error) && error.code === "server_without_template")
    return `${RECOMMENDED}.errorNoTemplate`;
  if (isFundusError(error) && error.code === "server_tools_not_discovered")
    return `${RECOMMENDED}.errorNotDiscovered`;
  return `${RECOMMENDED}.errorUnknown`;
}

function Recommendation({
  server,
  recommendation,
  etag,
}: {
  readonly server: Server;
  readonly recommendation: RecommendedPermission;
  readonly etag: string;
}) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState<Subject | undefined>(undefined);
  const [includeSubteams, setIncludeSubteams] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const keys = useRef(new Map<string, string>());
  // What the dialog was opened for: a refetch while it is open must not change the tools that are granted.
  const [confirming, setConfirming] = useState<
    { readonly recommendation: RecommendedPermission; readonly etag: string } | undefined
  >(undefined);
  const shown = confirming?.recommendation ?? recommendation;
  const description =
    (shown.description as Readonly<Record<string, string>>)[i18n.language] ?? shown.description.en;
  const apply = useMutation({
    mutationFn: ({
      grant,
      etag: ifMatch,
    }: {
      readonly grant: RecommendedPermissionGrant;
      readonly etag: string;
    }) => {
      const payload = JSON.stringify(grant);
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return client.servers.applyRecommendedPermissions(server.id, [grant], {
        ifMatch,
        idempotencyKey,
      });
    },
    onSuccess: async () => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      setConfirming(undefined);
      notifications.toast({ title: i18n.t(`${RECOMMENDED}.applied`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    // Grants it stored before a refusal show; the recommendations are read again only when the dialog closes,
    // so a refusal stays readable even if the server no longer recommends anything.
    onError: () => void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "permissions") }),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (subject === undefined || subject.type === "service_account" || confirming === undefined) return;
    apply.mutate({
      grant: {
        recommendation: confirming.recommendation.recommendation,
        grantees: [
          subject.type === "team"
            ? { type: "team", id: subject.id, includeSubteams }
            : { type: "user", id: subject.id },
        ],
      },
      etag: confirming.etag,
    });
  };
  return (
    <Alert
      tone="info"
      title={description}
      actions={
        <Dialog
          open={confirming !== undefined}
          onOpenChange={(next) => {
            if (apply.isPending) return;
            if (!next && apply.isError) void refetchAccess(queryClient, scope);
            apply.reset();
            setSubject(undefined);
            setIncludeSubteams(false);
            setSubmitted(false);
            setConfirming(next ? { recommendation, etag } : undefined);
          }}
        >
          <DialogTrigger asChild>
            <Button variant="secondary">{i18n.t(`${RECOMMENDED}.apply`)}</Button>
          </DialogTrigger>
          <DialogContent closeLabel={i18n.t("pages.access.grant.close")}>
            <form onSubmit={submit} noValidate>
              <DialogHeader>
                <DialogTitle>{i18n.t(`${RECOMMENDED}.applyTitle`)}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <ToolList recommendation={shown} />
                <SubjectPicker
                  legend={i18n.t(`${RECOMMENDED}.grantee`)}
                  types={["team", "user"]}
                  value={subject}
                  onChange={setSubject}
                  error={
                    submitted && subject === undefined
                      ? i18n.t("pages.access.grant.subjectRequired")
                      : undefined
                  }
                />
                {subject?.type === "team" ? (
                  <Field
                    label={i18n.t("pages.access.grant.includeSubteams")}
                    description={i18n.t("pages.access.grant.includeSubteamsDescription")}
                    orientation="horizontal"
                    controlPlacement="start"
                  >
                    <Switch checked={includeSubteams} onCheckedChange={setIncludeSubteams} />
                  </Field>
                ) : null}
                {apply.isError ? (
                  <Alert tone="danger" role="alert" title={i18n.t(`${RECOMMENDED}.failedTitle`)}>
                    {i18n.t(refusalKeyOf(apply.error))}
                  </Alert>
                ) : null}
              </DialogBody>
              <DialogFooter>
                <Button
                  variant="secondary"
                  disabled={apply.isPending}
                  onClick={() => {
                    if (apply.isError) void refetchAccess(queryClient, scope);
                    apply.reset();
                    setConfirming(undefined);
                  }}
                >
                  {i18n.t("pages.access.grant.cancel")}
                </Button>
                <Button type="submit" variant="primary" isLoading={apply.isPending}>
                  {i18n.t(`${RECOMMENDED}.applyConfirm`)}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      }
    >
      <ToolList recommendation={recommendation} />
    </Alert>
  );
}

/** The tools a recommendation grants and the ones the server does not list. */
function ToolList({ recommendation }: { readonly recommendation: RecommendedPermission }) {
  const i18n = useI18n();
  return (
    <>
      <Text>
        {i18n.t(`${RECOMMENDED}.audience_${recommendation.audience}`)}{" "}
        {recommendation.tools.map((tool, index) => (
          <span key={tool.id}>
            {index === 0 ? "" : ", "}
            <Code>{tool.exposedName}</Code>
          </span>
        ))}
      </Text>
      {recommendation.missingTools.length === 0 ? null : (
        <Text tone="muted">
          {i18n.t(`${RECOMMENDED}.missing`, { tools: recommendation.missingTools.join(", ") })}
        </Text>
      )}
    </>
  );
}
