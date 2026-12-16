import { isFundusError } from "../../../services/isFundusError.ts";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, Code, Field, Text, Textarea } from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.audit.request`. */
const REQUEST = "pages.audit.request";

/** The length a reason must have. */
const reasonLength = { min: 20, max: 2000 } as const;

export interface RequestReidentificationFormProps {
  /** The pseudonym whose person is asked for. */
  readonly pseudonym: string;
  /** The calls of the pseudonym the request cites, 1 to 100. */
  readonly auditRecordIds: readonly string[];
  readonly onCancel: () => void;
}

/** The message of a refused request, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (!isFundusError(error)) return `${REQUEST}.error.unknown`;
  if (
    error.code === "reidentification_open" ||
    error.code === "subject_erased" ||
    error.code === "person_required"
  )
    return `${REQUEST}.error.${error.code}`;
  if (error.status === 403) return `${REQUEST}.error.forbidden`;
  if (error.status === 400 || error.status === 422) return `${REQUEST}.error.invalid`;
  if (error.status === 404) return `${REQUEST}.error.notFound`;
  return `${REQUEST}.error.unknown`;
}

/**
 * Asks who is behind a pseudonym, citing calls of it and saying why. A
 * second person with `mcp-gateway.reidentify_audit` decides; the request,
 * its decision and the reveal are recorded, and the identity is shown
 * once, to the requester only.
 */
export function RequestReidentificationForm({
  pseudonym,
  auditRecordIds,
  onCancel,
}: RequestReidentificationFormProps) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const keys = useRef(new Map<string, string>());
  const request = useMutation({
    mutationFn: (text: string) => {
      const payload = JSON.stringify({ auditRecordIds, reason: text });
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return client.reidentifications.create({ auditRecordIds, reason: text }, { idempotencyKey });
    },
    onSuccess: async (requested) => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
      notifications.toast({ title: i18n.t(`${REQUEST}.sent`), tone: "success" });
      await navigate({ to: path(consoleAreas.audit, "reidentifications", requested.id) });
    },
  });
  const trimmed = reason.trim();
  const reasonError =
    submitted && trimmed.length < reasonLength.min
      ? i18n.t(`${REQUEST}.reasonTooShort`, { count: reasonLength.min })
      : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (trimmed.length < reasonLength.min) return;
    request.mutate(trimmed);
  };
  return (
    <form onSubmit={submit} noValidate>
      <Text>
        {i18n.t(`${REQUEST}.scope`, { count: auditRecordIds.length })} <Code>{pseudonym}</Code>
      </Text>
      <Alert tone="info" title={i18n.t(`${REQUEST}.fourEyesTitle`)}>
        {i18n.t(`${REQUEST}.fourEyesDescription`)}
      </Alert>
      <Field
        label={i18n.t(`${REQUEST}.reason`)}
        description={i18n.t(`${REQUEST}.reasonDescription`, { min: reasonLength.min, max: reasonLength.max })}
        error={reasonError}
        required
      >
        <Textarea
          value={reason}
          maxLength={reasonLength.max}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>
      {request.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${REQUEST}.failedTitle`)}>
          {i18n.t(refusalKeyOf(request.error))}
        </Alert>
      ) : null}
      <div>
        <Button variant="secondary" disabled={request.isPending} onClick={onCancel}>
          {i18n.t(`${REQUEST}.cancel`)}
        </Button>{" "}
        <Button type="submit" variant="primary" isLoading={request.isPending}>
          {i18n.t(`${REQUEST}.submit`)}
        </Button>
      </div>
    </form>
  );
}
