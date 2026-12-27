import { Alert, Button, Code, Field, Text, Textarea } from "@fundusstack/module-sdk/components";
import { type ReactElement, type FormEvent, useState } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRequestReidentification } from "../hooks/useRequestReidentification.ts";
import type { IRequestReidentificationFormProps } from "../interfaces/IRequestReidentificationFormProps.ts";
import { requestRefusalKeyOf } from "../services/requestRefusalKeyOf.ts";

/** Texts of `pages.audit.request`. */
const REQUEST = "pages.audit.request";

/** The length a reason must have. */
const REASON_LENGTH = { min: 20, max: 2000 } as const;

/**
 * Asks who is behind a pseudonym, citing calls of it and saying why. A
 * second person with `mcp-gateway.reidentify_audit` decides; the request,
 * its decision and the reveal are recorded, and the identity is shown
 * once, to the requester only.
 * @param props The pseudonym asked for, the calls the request cites, and how to cancel.
 * @returns The form.
 */
export function RequestReidentificationForm({
  pseudonym,
  auditRecordIds,
  onCancel,
}: IRequestReidentificationFormProps): ReactElement {
  const i18n = useI18n();
  const [reason, setReason] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const request = useRequestReidentification(auditRecordIds);
  const trimmed = reason.trim();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (trimmed.length < REASON_LENGTH.min) return;
    request.mutate(trimmed);
  };
  return (
    <form onSubmit={submit} noValidate className={STACK_CLASS}>
      <Text>
        {i18n.t(`${REQUEST}.scope`, { count: auditRecordIds.length })} <Code>{pseudonym}</Code>
      </Text>
      <Alert tone="info" title={i18n.t(`${REQUEST}.fourEyesTitle`)}>
        {i18n.t(`${REQUEST}.fourEyesDescription`)}
      </Alert>
      <ReasonField
        reason={reason}
        setReason={setReason}
        isTooShort={isSubmitted && trimmed.length < REASON_LENGTH.min}
      />
      {request.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${REQUEST}.failedTitle`)}>
          {i18n.t(requestRefusalKeyOf(request.error))}
        </Alert>
      ) : null}
      <Actions isPending={request.isPending} onCancel={onCancel} />
    </form>
  );
}

/** "Cancel" and "Send the request". */
function Actions({ isPending, onCancel }: { readonly isPending: boolean; readonly onCancel: () => void }) {
  const i18n = useI18n();
  return (
    <div>
      <Button variant="secondary" disabled={isPending} onClick={onCancel}>
        {i18n.t(`${REQUEST}.cancel`)}
      </Button>{" "}
      <Button type="submit" variant="primary" isLoading={isPending}>
        {i18n.t(`${REQUEST}.submit`)}
      </Button>
    </div>
  );
}

/** The reason of the request, with its error once a submitted one is too short. */
function ReasonField(props: {
  readonly reason: string;
  readonly setReason: (reason: string) => void;
  readonly isTooShort: boolean;
}) {
  const i18n = useI18n();
  return (
    <Field
      label={i18n.t(`${REQUEST}.reason`)}
      description={i18n.t(`${REQUEST}.reasonDescription`, { min: REASON_LENGTH.min, max: REASON_LENGTH.max })}
      error={props.isTooShort ? i18n.t(`${REQUEST}.reasonTooShort`, { count: REASON_LENGTH.min }) : undefined}
      required
    >
      <Textarea
        value={props.reason}
        maxLength={REASON_LENGTH.max}
        onChange={(event) => props.setReason(event.target.value)}
      />
    </Field>
  );
}
