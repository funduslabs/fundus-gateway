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

/** "Virtual servers › <current>" above the title of a page below the list. */
export function VirtualServersBreadcrumb({ current }: { readonly current: ReactNode }) {
  const { i18n } = usePlatform();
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
