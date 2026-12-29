import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalsBreadcrumbProps } from "../interfaces/IApprovalsBreadcrumbProps.ts";

/**
 * "Approvals › <current>" above the title of a page below the inbox.
 * @param props The page below the inbox.
 * @returns The breadcrumb.
 */
export function ApprovalsBreadcrumb({ current }: IApprovalsBreadcrumbProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.approvals.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.approvals)} activeOptions={{ exact: true }}>
              {i18n.fixed("pages.approvals.title")}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{current}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
