import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@fundusstack/ui";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** "Audit › <current>", or "Audit › Re-identifications › <current>" below the inbox. */
export function AuditBreadcrumb({
  current,
  inReidentifications = false,
}: {
  readonly current: ReactNode;
  readonly inReidentifications?: boolean;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.audit.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.audit)} activeOptions={{ exact: true }}>
              {i18n.t("pages.audit.title")}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {inReidentifications ? (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to={path(consoleAreas.audit, "reidentifications")} activeOptions={{ exact: true }}>
                  {i18n.t("pages.reidentifications.title")}
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        ) : null}
        <BreadcrumbItem>
          <BreadcrumbPage>{current}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
