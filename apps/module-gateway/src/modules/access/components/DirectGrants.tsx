import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { GrantsTable } from "../../../components/GrantsTable.tsx";
import { useAllPermissions } from "../../../hooks/useAllPermissions.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useSelectableTools } from "../../../hooks/useSelectableTools.ts";
import type { IDirectGrantsProps } from "../interfaces/IDirectGrantsProps.ts";
import { AccessLoadFailed } from "./AccessLoadFailed.tsx";

/** Texts of `pages.access.subject`. */
const SUBJECT = "pages.access.subject";

/**
 * The grants the subject holds directly; grants through teams count in the
 * decisions but are not listed.
 * @param props The person or team.
 * @returns The section.
 */
export function DirectGrants({ subject }: IDirectGrantsProps): ReactElement {
  const i18n = useI18n();
  const grants = useAllPermissions({ subject: [subject.id] });
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  return (
    <ConsoleSection
      title={i18n.fixed(`${SUBJECT}.grantsTitle`)}
      description={i18n.fixed(`${SUBJECT}.grantsDescription`)}
    >
      {grants.isError ? (
        <AccessLoadFailed
          title={i18n.fixed("pages.access.server.grantsFailedTitle")}
          onRetry={() => void grants.refetch()}
        />
      ) : (
        <GrantsTable
          grants={grants.data ?? []}
          caption={i18n.t(`${SUBJECT}.grantsTitle`)}
          tools={selectable.servers.flatMap(({ tools }) => tools)}
          servers={servers.data ?? []}
          isLoading={grants.isPending}
          empty={i18n.fixed(`${SUBJECT}.noGrants`)}
        />
      )}
    </ConsoleSection>
  );
}
