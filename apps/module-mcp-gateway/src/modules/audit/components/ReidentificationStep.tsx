import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationStepProps } from "../interfaces/IReidentificationStepProps.ts";
import { ReidentificationDecide } from "./ReidentificationDecide.tsx";
import { ReidentificationReveal } from "./ReidentificationReveal.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * What happens next, and the button for whoever takes it: the second
 * person decides a request, the requester reveals an approved one. Who
 * asked cannot decide (four eyes); nobody but the requester reveals.
 * @param props The request whose next step is shown, and where a revealed identity goes.
 * @returns The step, or how the request ended.
 */
export function ReidentificationStep({ request, onRevealed }: IReidentificationStepProps): ReactElement {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const isMine = request.requester.id === principal.id;
  const expiresAt =
    request.expiresAt === null
      ? ""
      : i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" });
  if (request.status === "requested")
    return isMine ? (
      <Alert tone="info" title={i18n.t(`${DETAIL}.waitingTitle`)}>
        {i18n.t(`${DETAIL}.waitingDescription`, { time: expiresAt })}
      </Alert>
    ) : (
      <ReidentificationDecide request={request} />
    );
  if (request.status === "approved")
    return isMine ? (
      <ReidentificationReveal request={request} onRevealed={onRevealed} />
    ) : (
      <Alert tone="info" title={i18n.t(`${DETAIL}.approvedTitle`)}>
        {i18n.t(`${DETAIL}.approvedDescription`, { time: expiresAt })}
      </Alert>
    );
  return <Ended request={request} />;
}

/** How a request ended: rejected, revealed or closed. */
function Ended({ request }: { readonly request: IReidentification }) {
  const i18n = useI18n();
  if (request.status === "rejected")
    return (
      <Alert tone="danger" title={i18n.t(`${DETAIL}.rejectedTitle`)}>
        {i18n.t(`${DETAIL}.rejectedDescription`)}
      </Alert>
    );
  if (request.status === "revealed")
    return (
      <Alert tone="success" title={i18n.t(`${DETAIL}.revealedTitle`)}>
        {i18n.t(`${DETAIL}.revealedDescription`, {
          time:
            request.revealedAt === null
              ? ""
              : i18n.formatDate(request.revealedAt, { dateStyle: "medium", timeStyle: "short" }),
        })}
      </Alert>
    );
  return (
    <Alert tone="neutral" title={i18n.t(`${DETAIL}.closedTitle`)}>
      {i18n.t(`${DETAIL}.closeReason.${request.closeReason ?? "expired"}`)}
    </Alert>
  );
}
