import { usePlatform } from "@funduslabs/module-sdk";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@funduslabs/ui";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { useConsolePath } from "../../console/useConsolePath.ts";

/** "Approvals › <current>" above the title of a page below the inbox. */
export function ApprovalsBreadcrumb({ current }: { readonly current: ReactNode }) {
  const { i18n } = usePlatform();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.approvals.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.approvals)} activeOptions={{ exact: true }}>
              {i18n.t("pages.approvals.title")}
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
