import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { usePlatform } from "@fundusstack/module-sdk";
import { Button } from "@fundusstack/module-sdk/components";
import { Link as RouterLink, useNavigate, useSearch } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import { auditFilterOf } from "../../../services/auditFilterOf.ts";
import { auditSearchOf } from "../../../services/auditSearchOf.ts";
import { searchParamsOf } from "../../../services/searchParamsOf.ts";
import type { IAuditFilter } from "../interfaces/IAuditFilter.ts";
import { AuditExplorer } from "./AuditExplorer.tsx";
import { ExportButtons } from "./ExportButtons.tsx";

/**
 * `/gateway/audit`: the pseudonymised audit log of the tenant's calls,
 * filtered by the URL's search parameters, with "why was this blocked?"
 * per record, the export of the filtered range as JSON or OCSF and the way
 * into the four-eyes re-identification.
 * @returns The page.
 */
export function AuditPage(): ReactElement {
  const navigate = useNavigate();
  const path = useConsolePath();
  const search = auditSearchOf(useSearch({ strict: false }));
  // A preset range ends now: fixed when it is chosen or refreshed, so the list's query stays the same while it is shown.
  const [now, setNow] = useState(() => Date.now());
  const filter = auditFilterOf(search, now);
  const setSearch = (next: IAuditSearch) => {
    if (next.range !== search.range) setNow(Date.now());
    void navigate({ to: path(consoleAreas.audit), search: searchParamsOf(next), replace: true });
  };
  return (
    <ConsolePage area={consoleAreas.audit} textKey="audit" actions={<AuditActions filter={filter} />}>
      <AuditExplorer
        search={search}
        setSearch={setSearch}
        filter={filter}
        now={now}
        onRefresh={() => setNow(Date.now())}
      />
    </ConsolePage>
  );
}

/** The export of the filtered range, the changes of the settings and, for who may re-identify, their requests. */
function AuditActions({ filter }: { readonly filter: IAuditFilter }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  return (
    <>
      <ExportButtons filter={filter} />{" "}
      <Button asChild variant="secondary">
        <RouterLink to={path(consoleAreas.settings)}>{i18n.fixed("pages.audit.settingChanges")}</RouterLink>
      </Button>
      {granted.has(PERMISSIONS.reidentifyAudit) ? (
        <>
          {" "}
          <Button asChild variant="secondary">
            <RouterLink to={path(consoleAreas.audit, "reidentifications")}>
              {i18n.fixed("pages.audit.reidentifications")}
            </RouterLink>
          </Button>
        </>
      ) : null}
    </>
  );
}
