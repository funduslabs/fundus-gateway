import { usePlatform } from "@fundusstack/module-sdk";
import { EmptyState, NavigationIcon, Page, PageHeader } from "@fundusstack/ui";
import type { ReactNode } from "react";
import type { ConsoleArea } from "../constants/consoleAreas.ts";
import { GatewayScope } from "./GatewayScope.tsx";
import { useI18n } from "../providers/i18n.tsx";

export interface ConsolePageProps {
  /** The area the page belongs to; its permission decides what is shown. */
  readonly area: ConsoleArea;
  /** Key of the page's texts: `pages.<key>.title` and `pages.<key>.description`. */
  readonly textKey: string;
  /** Replaces the title of `textKey`, e.g. with the name of the object the page shows. */
  readonly title?: ReactNode;
  /** Replaces the description of `textKey`. */
  readonly description?: ReactNode;
  /** The page's actions, right of the title. */
  readonly actions?: ReactNode;
  /** Above the title, usually a `Breadcrumb`. */
  readonly breadcrumb?: ReactNode;
  /** The page's content. */
  readonly children?: ReactNode;
  /**
   * Opens the page to anyone holding one of these permissions instead of
   * the area's, e.g. a server's page also to approvers, who block it.
   */
  readonly anyPermission?: readonly string[];
  /** Permissions the page needs on top of the area's (or `anyPermission`), every one of them. */
  readonly allPermissions?: readonly string[];
}

/**
 * The frame of every console page: the page's heading and, inside the
 * gateway client scope, its content, actions and breadcrumb, which may
 * read the gateway. Without the area's permission it shows why instead,
 * under the area's own title; this only hides, the service enforces.
 */
export function ConsolePage({
  area,
  textKey,
  title,
  description,
  actions,
  breadcrumb,
  children,
  anyPermission,
  allPermissions = [],
}: ConsolePageProps) {
  const i18n = useI18n();
  const { permissions } = usePlatform();
  const required = anyPermission ?? (area.permission === undefined ? [] : [area.permission]);
  const allowed =
    (required.length === 0 || required.some((permission) => permissions.has(permission))) &&
    allPermissions.every((permission) => permissions.has(permission));
  const ownTitle = i18n.t(`pages.${textKey}.title`);
  const ownDescription = i18n.t(`pages.${textKey}.description`);
  if (!allowed) {
    return (
      <Page width="full">
        <PageHeader title={ownTitle} description={ownDescription} />
        <EmptyState
          icon={<NavigationIcon name="lock" />}
          title={i18n.t("console.forbiddenTitle")}
          description={i18n.t("console.forbiddenDescription")}
        />
      </Page>
    );
  }
  return (
    <GatewayScope>
      <Page width="full">
        <PageHeader
          title={title ?? ownTitle}
          description={description ?? ownDescription}
          actions={actions}
          breadcrumb={breadcrumb}
        />
        {children}
      </Page>
    </GatewayScope>
  );
}
