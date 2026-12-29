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
import type { IAccessBreadcrumbProps } from "../interfaces/IAccessBreadcrumbProps.ts";

/**
 * "Access › <current>" above the title of a page below the list.
 * @param props The page the breadcrumb ends with.
 * @returns The breadcrumb.
 */
export function AccessBreadcrumb({ current }: IAccessBreadcrumbProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.access.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.access)} activeOptions={{ exact: true }}>
              {i18n.fixed("pages.access.title")}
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
