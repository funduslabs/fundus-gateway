import type { AuditRecord } from "@fundusstack/mcp-gateway-sdk";
import { Code } from "@fundusstack/ui";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useI18n } from "../../../providers/i18n.tsx";

/**
 * The caller of an audit record as the log names it: a person always by
 * their pseudonym, never by name; only a re-identification
 * with four eyes reveals who it is. A service account is not pseudonymised
 * and keeps its name.
 */
export function Caller({ record }: { readonly record: Pick<AuditRecord, "principal" | "principalType"> }) {
  const i18n = useI18n();
  if (record.principalType === "service_account")
    return <PrincipalName principal={{ type: "service_account", id: record.principal }} />;
  return (
    <>
      {i18n.t("pages.audit.pseudonym")} <Code className="break-all">{record.principal}</Code>
    </>
  );
}
