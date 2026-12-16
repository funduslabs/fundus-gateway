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

/** "Virtual servers › <current>" above the title of a page below the list. */
export function VirtualServersBreadcrumb({ current }: { readonly current: ReactNode }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.virtualServers.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.virtualServers)} activeOptions={{ exact: true }}>
              {i18n.t("pages.virtualServers.title")}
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
