import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { Badge, Code, DescriptionList, Link } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { searchParamsOf } from "../../../services/searchParamsOf.ts";
import { REIDENTIFICATION_TONE } from "../constants/REIDENTIFICATION_TONE.ts";
import type { IReidentificationRequestSectionProps } from "../interfaces/IReidentificationRequestSectionProps.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * Who asked, why, when, until when, and the calls the request cites.
 * @param props The re-identification request whose requester, reason and calls are shown.
 * @returns The section.
 */
export function ReidentificationRequestSection({
  request,
}: IReidentificationRequestSectionProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsoleSection title={i18n.t(`${DETAIL}.requestTitle`)}>
      <DescriptionList
        items={[
          {
            key: "status",
            term: i18n.t(`${DETAIL}.status`),
            details: <Status request={request} />,
          },
          {
            key: "pseudonym",
            term: i18n.t(`${DETAIL}.pseudonym`),
            details: <Code className="break-all">{request.pseudonym}</Code>,
          },
          {
            key: "requester",
            term: i18n.t(`${DETAIL}.requester`),
            details: <PrincipalName principal={request.requester} />,
          },
          { key: "reason", term: i18n.t(`${DETAIL}.reason`), details: request.reason },
          {
            key: "createdAt",
            term: i18n.t(`${DETAIL}.createdAt`),
            details: i18n.formatDate(request.createdAt, { dateStyle: "medium", timeStyle: "short" }),
          },
          ...expiresAtItems(i18n, request),
          {
            key: "records",
            term: i18n.t(`${DETAIL}.records`, { count: request.auditRecordIds.length }),
            details: <CitedRecords request={request} />,
          },
        ]}
      />
    </ConsoleSection>
  );
}

/** The status of the request. */
function Status({ request }: { readonly request: IReidentification }) {
  const i18n = useI18n();
  return (
    <Badge tone={REIDENTIFICATION_TONE[request.status]}>
      {i18n.t(`pages.reidentifications.status.${request.status}`)}
    </Badge>
  );
}

/** Until when the request may be decided or revealed, none when it does not expire. */
function expiresAtItems(i18n: IConsoleI18n, request: IReidentification) {
  if (request.expiresAt === null) return [];
  return [
    {
      key: "expiresAt",
      term: i18n.t(`${DETAIL}.expiresAt_${request.status === "approved" ? "reveal" : "decide"}`),
      details: i18n.formatDate(request.expiresAt, { dateStyle: "medium", timeStyle: "short" }),
    },
  ];
}

/** The calls the request cites, each a link to its details in the audit log. */
function CitedRecords({ request }: { readonly request: IReidentification }) {
  const path = useConsolePath();
  return (
    <>
      {request.auditRecordIds.map((id, index) => (
        <span key={id}>
          {index === 0 ? null : ", "}
          <Link asChild>
            <RouterLink
              to={path(consoleAreas.audit)}
              search={searchParamsOf({
                range: "30d",
                decision: "all",
                principal: request.pseudonym,
                record: id,
              })}
            >
              <Code className="break-all">{id}</Code>
            </RouterLink>
          </Link>
        </span>
      ))}
    </>
  );
}
