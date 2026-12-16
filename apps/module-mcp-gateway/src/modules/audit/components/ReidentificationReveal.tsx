import { Alert, Button } from "@fundusstack/ui";
import { useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRevealReidentification } from "../hooks/useRevealReidentification.ts";
import type { IReidentificationRevealProps } from "../interfaces/IReidentificationRevealProps.ts";
import { reidentificationRefusalKeyOf } from "../services/reidentificationRefusalKeyOf.ts";
import { ReidentificationRevealDialog } from "./ReidentificationRevealDialog.tsx";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * The requester's reveal of an approved request, after a confirmation that
 * says it is recorded and shown once. The answer is never cached: it lives
 * in the page until the requester leaves it.
 * @param props The approved request the requester reveals, and where the identity goes.
 * @returns The notice with the reveal button, its refusal and the confirmation.
 */
export function ReidentificationReveal({ request, onRevealed }: IReidentificationRevealProps) {
  const i18n = useI18n();
  const [confirming, setConfirming] = useState(false);
  const { pending, error, reveal } = useRevealReidentification({
    reidentificationId: request.id,
    onRevealed,
    onAnswered: () => setConfirming(false),
  });
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.t(`${DETAIL}.revealTitle`)}
        actions={
          <Button variant="primary" isLoading={pending} onClick={() => setConfirming(true)} data-reveal="">
            {i18n.t(`${DETAIL}.reveal`)}
          </Button>
        }
      >
        {i18n.t(`${DETAIL}.revealDescription`, {
          time:
            request.expiresAt === null
              ? ""
              : i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" }),
        })}
      </Alert>
      {error === undefined ? null : (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.revealFailedTitle`)}>
          {i18n.t(reidentificationRefusalKeyOf(error))}
        </Alert>
      )}
      <ReidentificationRevealDialog
        open={confirming}
        setOpen={setConfirming}
        pending={pending}
        reveal={reveal}
      />
    </>
  );
}
