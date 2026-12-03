import type { AuditRecord } from "@funduslabs/mcp-gateway-sdk";
import { usePlatform } from "@funduslabs/module-sdk";
import { Code } from "@funduslabs/ui";
import { PrincipalName } from "../../console/PrincipalName.tsx";

/**
 * The caller of an audit record as the log names it: a person always by
 * their pseudonym, never by name (ADR 0003 §2); only a re-identification
 * with four eyes reveals who it is. A service account is not pseudonymised
 * and keeps its name.
 */
export function Caller({ record }: { readonly record: Pick<AuditRecord, "principal" | "principalType"> }) {
  const { i18n } = usePlatform();
  if (record.principalType === "service_account")
    return <PrincipalName principal={{ type: "service_account", id: record.principal }} />;
  return (
    <>
      {i18n.t("pages.audit.pseudonym")} <Code className="break-all">{record.principal}</Code>
    </>
  );
}
