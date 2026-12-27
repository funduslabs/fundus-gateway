import { Alert, Button } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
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
export function ReidentificationReveal({ request, onRevealed }: IReidentificationRevealProps): ReactElement {
  const i18n = useI18n();
  const [isConfirming, setIsConfirming] = useState(false);
  const { isPending, error, reveal } = useRevealReidentification({
    reidentificationId: request.id,
    onRevealed,
    onAnswered: () => setIsConfirming(false),
  });
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.t(`${DETAIL}.revealTitle`)}
        actions={<RevealButton isPending={isPending} onClick={() => setIsConfirming(true)} />}
      >
        {i18n.t(`${DETAIL}.revealDescription`, {
          time:
            request.expiresAt === null
              ? ""
              : i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" }),
        })}
      </Alert>
      <RevealRefusal error={error} />
      <ReidentificationRevealDialog
        isOpen={isConfirming}
        setIsOpen={setIsConfirming}
        isPending={isPending}
        reveal={reveal}
      />
    </>
  );
}

/** Why the gateway refused the reveal, once it has. */
function RevealRefusal({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  if (error === undefined) return null;
  return (
    <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.revealFailedTitle`)}>
      {i18n.t(reidentificationRefusalKeyOf(error))}
    </Alert>
  );
}

/** The button that asks for the confirmation before the reveal. */
function RevealButton({ isPending, onClick }: { readonly isPending: boolean; readonly onClick: () => void }) {
  const i18n = useI18n();
  return (
    <Button variant="primary" isLoading={isPending} onClick={onClick} data-reveal="">
      {i18n.t(`${DETAIL}.reveal`)}
    </Button>
  );
}
