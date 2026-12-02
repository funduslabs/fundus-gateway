import { usePlatform } from "@funduslabs/module-sdk";
import { EmptyState, NavigationIcon, Page, PageHeader } from "@funduslabs/ui";
import type { ReactNode } from "react";
import type { ConsoleArea } from "./consoleAreas.ts";
import { GatewayScope } from "./GatewayScope.tsx";

export interface ConsolePageProps {
  /** The area the page belongs to; its permission decides what is shown. */
  readonly area: ConsoleArea;
  /** Key of the page's texts: `pages.<key>.title` and `pages.<key>.description`. */
  readonly textKey: string;
  /** The page's content. */
  readonly children?: ReactNode;
}

/**
 * The frame of every console page: the page's heading and, inside the
 * gateway client scope, its content. Without the area's permission it shows
 * why instead; this only hides, the service enforces (ADR G-0016 §4.5).
 */
export function ConsolePage({ area, textKey, children }: ConsolePageProps) {
  const { i18n, permissions } = usePlatform();
  const allowed = area.permission === undefined || permissions.has(area.permission);
  return (
    <Page>
      <PageHeader
        title={i18n.t(`pages.${textKey}.title`)}
        description={i18n.t(`pages.${textKey}.description`)}
      />
      {allowed ? (
        <GatewayScope>{children}</GatewayScope>
      ) : (
        <EmptyState
          icon={<NavigationIcon name="lock" />}
          title={i18n.t("console.forbiddenTitle")}
          description={i18n.t("console.forbiddenDescription")}
        />
      )}
    </Page>
  );
}
