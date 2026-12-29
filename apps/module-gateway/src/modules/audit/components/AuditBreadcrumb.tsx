import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditBreadcrumbProps } from "../interfaces/IAuditBreadcrumbProps.ts";
import type { ReactElement } from "react";

/**
 * "Audit › <current>", or "Audit › Re-identifications › <current>" below the inbox.
 * @param props The page below the audit log, and whether it is below the inbox of re-identifications.
 * @returns The breadcrumb.
 */
export function AuditBreadcrumb({
  current,
  isInReidentifications = false,
}: IAuditBreadcrumbProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.audit.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.audit)} activeOptions={{ exact: true }}>
              {i18n.fixed("pages.audit.title")}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {isInReidentifications ? (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to={path(consoleAreas.audit, "reidentifications")} activeOptions={{ exact: true }}>
                  {i18n.fixed("pages.reidentifications.title")}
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
