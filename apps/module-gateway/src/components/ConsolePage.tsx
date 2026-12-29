import { usePlatform } from "@fundusstack/module-sdk";
import { EmptyState, NavigationIcon, Page, PageHeader } from "@fundusstack/module-sdk/components";
import type { ReactElement, ReactNode } from "react";
import { STACK_CLASS } from "../constants/STACK_CLASS.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { IConsolePageProps } from "../interfaces/IConsolePageProps.ts";
import { GatewayScope } from "./GatewayScope.tsx";

/**
 * The frame of every console page: the page's heading and, inside the
 * gateway client scope, its content, actions and breadcrumb, which may
 * read the gateway. Without the area's permission it shows why instead,
 * under the area's own title; this only hides, the service enforces.
 * @param props The area of the page, its texts, actions and content.
 * @returns The page.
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
}: IConsolePageProps): ReactElement {
  const i18n = useI18n();
  const { permissions } = usePlatform();
  const required = anyPermission ?? (area.permission === undefined ? [] : [area.permission]);
  const isAllowed =
    (required.length === 0 || required.some((permission) => permissions.has(permission))) &&
    allPermissions.every((permission) => permissions.has(permission));
  const ownTitle = i18n.fixed(`pages.${textKey}.title`);
  const ownDescription = i18n.fixed(`pages.${textKey}.description`);
  if (!isAllowed) return <ConsolePageForbidden title={ownTitle} description={ownDescription} />;
  return (
    <GatewayScope>
      <Page width="full">
        <PageHeader
          title={title ?? ownTitle}
          description={description ?? ownDescription}
          actions={actions}
          breadcrumb={breadcrumb}
        />
        <div className={STACK_CLASS}>{children}</div>
      </Page>
    </GatewayScope>
  );
}

/** The area's own title and why the page is not shown. */
function ConsolePageForbidden({
  title,
  description,
}: {
  readonly title: ReactNode;
  readonly description: ReactNode;
}) {
  const i18n = useI18n();
  return (
    <Page width="full">
      <PageHeader title={title} description={description} />
      <EmptyState
        icon={<NavigationIcon name="lock" />}
        title={i18n.fixed("console.forbiddenTitle")}
        description={i18n.fixed("console.forbiddenDescription")}
      />
    </Page>
  );
}
