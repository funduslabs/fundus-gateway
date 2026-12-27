import { useAuditRecord } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  SheetBody,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Spinner,
} from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import type { IAuditRecordDetailProps } from "../interfaces/IAuditRecordDetailProps.ts";
import { AuditRecordCallDetails } from "./AuditRecordCallDetails.tsx";
import { AuditRecordCallerActions } from "./AuditRecordCallerActions.tsx";
import { AuditRecordExplanation } from "./AuditRecordExplanation.tsx";
import { AuditRecordSimilarCalls } from "./AuditRecordSimilarCalls.tsx";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";

/** Texts of `pages.audit.detail`. */
const DETAIL = "pages.audit.detail";

/**
 * The details of one record in the panel: why it was decided so, the call,
 * calls like it and its caller; a spinner before, a notice when it cannot be read.
 * @param props The record whose details are shown and the explorer's state.
 * @returns The header and body of the panel.
 */
export function AuditRecordDetail({
  recordId,
  search,
  setSearch,
  names,
}: IAuditRecordDetailProps): ReactElement {
  const i18n = useI18n();
  const record = useAuditRecord(recordId);
  if (record.data === undefined) return <Loading error={record.isError ? record.error : undefined} />;
  const data = record.data;
  const time = i18n.formatDate(data.startedAt, { dateStyle: "medium", timeStyle: "medium" });
  return (
    <>
      <SheetHeader>
        <SheetTitle>{i18n.t(`${DETAIL}.title_${data.decision}`)}</SheetTitle>
        <SheetDescription>
          {i18n.t(`${DETAIL}.description`, { item: data.exposedName ?? data.method, time })}
        </SheetDescription>
      </SheetHeader>
      <SheetBody className={STACK_CLASS}>
        <AuditRecordExplanation record={data} />
        <AuditRecordCallDetails record={data} names={names} />
        <AuditRecordSimilarCalls record={data} search={search} setSearch={setSearch} />
        <AuditRecordCallerActions record={data} search={search} setSearch={setSearch} />
      </SheetBody>
    </>
  );
}

/** The record is being read, or reading it failed (`error`). */
function Loading({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  return (
    <>
      <SheetHeader>
        <SheetTitle>{i18n.t(`${DETAIL}.title`)}</SheetTitle>
        <SheetDescription>{i18n.t(`${DETAIL}.loading`)}</SheetDescription>
      </SheetHeader>
      <SheetBody className={STACK_CLASS}>
        {error === undefined ? (
          <Spinner label={i18n.t(`${DETAIL}.loading`)} />
        ) : (
          <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.loadFailedTitle`)}>
            {i18n.t(
              apiErrorOf(error)?.status === 404 ? `${DETAIL}.notFound` : "pages.audit.loadFailedDescription",
            )}
          </Alert>
        )}
      </SheetBody>
    </>
  );
}
