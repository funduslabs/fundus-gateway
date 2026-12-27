import { Code } from "@fundusstack/module-sdk/components";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ICallerProps } from "../interfaces/ICallerProps.ts";
import type { ReactElement } from "react";

/**
 * The caller of an audit record as the log names it: a person always by
 * their pseudonym, never by name; only a re-identification
 * with four eyes reveals who it is. A service account is not pseudonymised
 * and keeps its name.
 * @param props The audit record whose caller is named.
 * @returns The caller's name or pseudonym.
 */
export function Caller({ record }: ICallerProps): ReactElement {
  const i18n = useI18n();
  if (record.principalType === "service_account")
    return <PrincipalName principal={{ type: "service_account", id: record.principal }} />;
  return (
    <>
      {i18n.t("pages.audit.pseudonym")} <Code className="break-all">{record.principal}</Code>
    </>
  );
}
