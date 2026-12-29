import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { useReidentification } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Code } from "@fundusstack/module-sdk/components";
import { MaskedTexts } from "../../../providers/MaskedTexts.tsx";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationPageProps } from "../interfaces/IReidentificationPageProps.ts";
import { AuditBreadcrumb } from "./AuditBreadcrumb.tsx";
import { ReidentificationDetail } from "./ReidentificationDetail.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * One request to learn who is behind a pseudonym: who asked, why and for
 * which calls; a second person approves or rejects it with a comment; the
 * requester reveals the identity once, in a view marked as re-identified.
 * @param props The re-identification request the page shows.
 * @returns The page.
 */
export function ReidentificationPage({ reidentificationId }: IReidentificationPageProps): ReactElement {
  const i18n = useI18n();
  const { tenant, principal } = usePlatform();
  return (
    <MaskedTexts>
      <ConsolePage
        area={consoleAreas.audit}
        textKey="reidentifications"
        allPermissions={[PERMISSIONS.reidentifyAudit]}
        title={<ReidentificationTitle reidentificationId={reidentificationId} />}
        description={i18n.t(`${DETAIL}.description`)}
        breadcrumb={
          <AuditBreadcrumb
            isInReidentifications
            current={<ReidentificationTitle reidentificationId={reidentificationId} />}
          />
        }
      >
        {/* A revealed identity belongs to one request of one session: another one starts empty. */}
        <ReidentificationDetail
          key={`${tenant.id}:${principal.id}:${reidentificationId}`}
          reidentificationId={reidentificationId}
        />
      </ConsolePage>
    </MaskedTexts>
  );
}

/** "Re-identify <pseudonym>", once the request is read. */
function ReidentificationTitle({ reidentificationId }: { readonly reidentificationId: string }) {
  const i18n = useI18n();
  const request = useReidentification(reidentificationId);
  if (request.data === undefined) return <>{i18n.t(`${DETAIL}.title`)}</>;
  return (
    <>
      {i18n.t(`${DETAIL}.titleOf`)} <Code className="break-all">{request.data.pseudonym}</Code>
    </>
  );
}
