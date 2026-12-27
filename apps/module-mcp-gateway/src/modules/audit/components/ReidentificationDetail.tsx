import type { IRevealedReidentification } from "@fundusstack/mcp-gateway-sdk";
import { useReidentification } from "@fundusstack/mcp-gateway-sdk/react";
import { Alert, Button, EmptyState, NavigationIcon, Spinner } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import type { IReidentificationDetailProps } from "../interfaces/IReidentificationDetailProps.ts";
import { ReidentificationDecisionSection } from "./ReidentificationDecisionSection.tsx";
import { ReidentificationRequestSection } from "./ReidentificationRequestSection.tsx";
import { ReidentificationRevealedIdentity } from "./ReidentificationRevealedIdentity.tsx";
import { ReidentificationStep } from "./ReidentificationStep.tsx";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * The next step or the revealed identity, the request and its decision. The
 * revealed identity lives in this component's state only, never in a cache.
 * @param props The re-identification request whose details are shown.
 * @returns The sections of the request.
 */
export function ReidentificationDetail({ reidentificationId }: IReidentificationDetailProps): ReactElement {
  const i18n = useI18n();
  const request = useReidentification(reidentificationId);
  const [revealed, setRevealed] = useState<IRevealedReidentification | undefined>(undefined);
  if (request.data === undefined) {
    if (request.isError) return <LoadProblem error={request.error} />;
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  return (
    <>
      {revealed === undefined ? (
        <ReidentificationStep request={request.data} onRevealed={setRevealed} />
      ) : (
        <ReidentificationRevealedIdentity revealed={revealed} />
      )}
      <ReidentificationRequestSection request={request.data} />
      <ReidentificationDecisionSection request={request.data} />
    </>
  );
}

/** Why the request cannot be shown: it does not exist, or reading it failed. */
function LoadProblem({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <RouterLink to={path(consoleAreas.audit, "reidentifications")}>{i18n.t(`${DETAIL}.back`)}</RouterLink>
    </Button>
  );
  return apiErrorOf(error)?.status === 404 ? (
    <EmptyState
      icon={<NavigationIcon name="inbox" />}
      title={i18n.t(`${DETAIL}.notFoundTitle`)}
      description={i18n.t(`${DETAIL}.notFoundDescription`)}
      actions={back}
    />
  ) : (
    <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.loadFailedTitle`)} actions={back}>
      {i18n.t("pages.audit.loadFailedDescription")}
    </Alert>
  );
}
