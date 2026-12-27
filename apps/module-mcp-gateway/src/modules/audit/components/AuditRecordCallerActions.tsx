import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { usePlatform } from "@fundusstack/module-sdk";
import { Button } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditRecordCallerActionsProps } from "../interfaces/IAuditRecordCallerActionsProps.ts";
import { RequestReidentificationForm } from "./RequestReidentificationForm.tsx";

/** Texts of `pages.audit.detail`. */
const DETAIL = "pages.audit.detail";

/**
 * The caller's other calls, those of the client, and for a person, the request to learn who is
 * behind the pseudonym (`mcp-gateway.reidentify_audit`, four eyes).
 * @param props The record whose caller the actions concern, and the explorer's state.
 * @returns The section.
 */
export function AuditRecordCallerActions({
  record,
  search,
  setSearch,
}: IAuditRecordCallerActionsProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const [requesting, setRequesting] = useState(false);
  const { record: _open, ...listed } = search;
  const mayRequest = record.principalType === "user" && granted.has(PERMISSIONS.reidentifyAudit);
  return (
    <ConsoleSection
      title={i18n.t(`${DETAIL}.callerTitle`)}
      description={i18n.t(`${DETAIL}.callerDescription`)}
    >
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={search.principal === record.principal}
          onClick={() => setSearch({ ...listed, principal: record.principal })}
        >
          {i18n.t(`${DETAIL}.filterCaller`)}
        </Button>
        <ClientButton record={record} search={search} setSearch={setSearch} />
        {mayRequest && !requesting ? (
          <Button variant="secondary" onClick={() => setRequesting(true)}>
            {i18n.t(`${DETAIL}.requestReidentification`)}
          </Button>
        ) : null}
      </div>
      {mayRequest && requesting ? (
        <RequestReidentificationForm
          pseudonym={record.principal}
          auditRecordIds={[record.id]}
          onCancel={() => setRequesting(false)}
        />
      ) : null}
    </ConsoleSection>
  );
}

/** "Show only this client's calls", for a call through a client. */
function ClientButton({ record, search, setSearch }: IAuditRecordCallerActionsProps) {
  const i18n = useI18n();
  const { record: _open, ...listed } = search;
  const { client } = record;
  if (client === null) return null;
  return (
    <Button
      variant="secondary"
      disabled={search.client === client}
      onClick={() => setSearch({ ...listed, client })}
    >
      {i18n.t(`${DETAIL}.filterClient`)}
    </Button>
  );
}
