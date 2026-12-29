import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IServer } from "@fundusstack/gateway-sdk";
import { useRecommendedPermissions } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRecommendationDialog } from "../hooks/useRecommendationDialog.ts";
import type { IRecommendationProps } from "../interfaces/IRecommendationProps.ts";
import type { IRecommendedPermissionsSectionProps } from "../interfaces/IRecommendedPermissionsSectionProps.ts";
import { RecommendationDialog } from "./RecommendationDialog.tsx";
import { RecommendedTools } from "./RecommendedTools.tsx";

/** Texts of `pages.access.recommended`. */
const RECOMMENDED = "pages.access.recommended";

/**
 * The permissions the server's catalog template recommends, resolved
 * against its tools, each applied to a team or user chosen here
 * (`gateway.manage_servers`). Nothing shows for a server without a
 * template or without recommendations.
 * @param props The server.
 * @returns The section, or nothing.
 */
export function RecommendedPermissionsSection({
  server,
}: IRecommendedPermissionsSectionProps): ReactElement | null {
  const { permissions: granted } = usePlatform();
  if (server.template === null || !granted.has(PERMISSIONS.manageServers)) return null;
  return <Recommendations server={server} />;
}

/** The server's recommendations, once read and when there are any. */
function Recommendations({ server }: { readonly server: IServer }) {
  const i18n = useI18n();
  const recommended = useRecommendedPermissions(server.id);
  if (recommended.data === undefined || recommended.data.items.length === 0) return null;
  const etag = recommended.data.etag;
  return (
    <ConsoleSection
      title={i18n.fixed(`${RECOMMENDED}.title`)}
      description={i18n.fixed(`${RECOMMENDED}.description`)}
    >
      {recommended.data.items.map((recommendation) => (
        <Recommendation key={recommendation.id} server={server} recommendation={recommendation} etag={etag} />
      ))}
    </ConsoleSection>
  );
}

/** One recommendation with its tools and the dialog that applies it. */
function Recommendation(props: IRecommendationProps) {
  const dialog = useRecommendationDialog(props);
  return (
    <Alert tone="info" title={dialog.description} actions={<RecommendationDialog dialog={dialog} />}>
      <RecommendedTools recommendation={props.recommendation} />
    </Alert>
  );
}
