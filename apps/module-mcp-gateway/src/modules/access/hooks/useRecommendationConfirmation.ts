import type { IRecommendedPermission } from "@fundusstack/mcp-gateway-sdk";
import { useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRefetchAccess } from "../../../hooks/useRefetchAccess.ts";
import type { IRecommendationProps } from "../interfaces/IRecommendationProps.ts";
import { useApplyRecommendedPermissions } from "./useApplyRecommendedPermissions.ts";

/**
 * The recommendation a dialog was opened for and the request that applies
 * it: a refetch while the dialog is open must not change the tools that are
 * granted.
 * @param props The server, the recommendation as read last and the version of the recommendations.
 * @returns What the dialog was opened for, what it shows, the request, and how to open or close it.
 */
export function useRecommendationConfirmation({ server, recommendation, etag }: IRecommendationProps) {
  const i18n = useI18n();
  const refetchAccess = useRefetchAccess();
  // What the dialog was opened for: a refetch while it is open must not change the tools that are granted.
  const [confirming, setConfirming] = useState<
    { readonly recommendation: IRecommendedPermission; readonly etag: string } | undefined
  >(undefined);
  const shown = confirming?.recommendation ?? recommendation;
  const description =
    (shown.description as Readonly<Record<string, string>>)[i18n.language] ?? shown.description.en;
  const apply = useApplyRecommendedPermissions({
    serverId: server.id,
    onApplied: () => setConfirming(undefined),
  });
  const setOpen = (next: boolean) => {
    if (!next && apply.isError) void refetchAccess();
    apply.reset();
    setConfirming(next ? { recommendation, etag } : undefined);
  };
  return { confirming, shown, description, apply, setOpen };
}
