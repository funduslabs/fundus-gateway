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
import type { ICatalogBreadcrumbProps } from "../interfaces/ICatalogBreadcrumbProps.ts";

/**
 * "Catalog › <current>" above the title of a page below the catalog.
 * @param props The page below the catalog.
 * @returns The breadcrumb.
 */
export function CatalogBreadcrumb({ current }: ICatalogBreadcrumbProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Breadcrumb aria-label={i18n.t("pages.catalog.breadcrumb")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to={path(consoleAreas.catalog)} activeOptions={{ exact: true }}>
              {i18n.fixed("pages.catalog.title")}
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
