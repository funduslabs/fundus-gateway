import { Alert, Button } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useReidentificationDecision } from "../hooks/useReidentificationDecision.ts";
import type { IReidentificationDecideProps } from "../interfaces/IReidentificationDecideProps.ts";
import { reidentificationRefusalKeyOf } from "../services/reidentificationRefusalKeyOf.ts";
import { ReidentificationDecideDialog } from "./ReidentificationDecideDialog.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * Approve or reject, with the comment both need, as the second person.
 * @param props The re-identification request the second person decides.
 * @returns The notice with its buttons and the dialog.
 */
export function ReidentificationDecide({ request }: IReidentificationDecideProps): ReactElement {
  const i18n = useI18n();
  const decision = useReidentificationDecision(request);
  const { decide, open, outcome } = decision;
  return (
    <>
      <Alert
        tone="warning"
        title={i18n.t(`${DETAIL}.decideTitle`)}
        actions={
          <>
            <Button variant="primary" onClick={() => open("approve")}>
              {i18n.t(`${DETAIL}.approve`)}
            </Button>{" "}
            <Button variant="danger" onClick={() => open("reject")}>
              {i18n.t(`${DETAIL}.reject`)}
            </Button>
          </>
        }
      >
        {i18n.t(`${DETAIL}.decideDescription`)}
      </Alert>
      {decide.isError && outcome === undefined ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.failedTitle`)}>
          {i18n.t(reidentificationRefusalKeyOf(decide.error))}
        </Alert>
      ) : null}
      <ReidentificationDecideDialog decision={decision} />
    </>
  );
}
