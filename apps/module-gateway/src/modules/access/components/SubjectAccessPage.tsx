import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { StopButton } from "../../../components/StopButton.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import type { ISubject } from "../../../interfaces/ISubject.ts";
import type { ISubjectType } from "../../../interfaces/ISubjectType.ts";
import { isSubjectId } from "../../../services/isSubjectId.ts";
import type { ISubjectAccessPageProps } from "../interfaces/ISubjectAccessPageProps.ts";
import { AccessBreadcrumb } from "./AccessBreadcrumb.tsx";
import { DirectGrants } from "./DirectGrants.tsx";
import { ToolDecisions } from "./ToolDecisions.tsx";

/** Texts of `pages.access.subject`. */
const SUBJECT = "pages.access.subject";

/** Who opens a person's or team's access: whoever manages grants or stops people. */
const subjectAccessPermissions = [PERMISSIONS.manageServers, stopPermission] as const;

/** The subject of the path, when its kind and id are valid. */
function subjectOf(type: string, id: string): ISubject | undefined {
  const kinds: readonly ISubjectType[] = ["user", "team", "service_account"];
  const kind = kinds.find((candidate) => candidate === type);
  return kind !== undefined && isSubjectId(id) ? { type: kind, id } : undefined;
}

/**
 * "What may this person or team do?": for a user or service account, every
 * approved tool with the gateway's decision for a call now and why, in one
 * sentence; for anyone, the grants they hold directly. A person is stopped
 * and released here too.
 * @param props The kind and id of the person or team, from the path.
 * @returns The page.
 */
export function SubjectAccessPage({ subjectType, subjectId }: ISubjectAccessPageProps): ReactElement {
  const i18n = useI18n();
  const subject = subjectOf(subjectType, subjectId);
  const title =
    subject === undefined ? i18n.fixed(`${SUBJECT}.title`) : <PrincipalName principal={subject} />;
  return (
    <ConsolePage
      area={consoleAreas.access}
      anyPermission={subjectAccessPermissions}
      textKey="access"
      title={title}
      description={i18n.fixed(
        subject?.type === "team" ? `${SUBJECT}.teamDescription` : `${SUBJECT}.description`,
      )}
      breadcrumb={<AccessBreadcrumb current={title} />}
      actions={subject === undefined ? undefined : <PersonStop subject={subject} />}
    >
      {subject === undefined ? <SubjectMissing /> : <SubjectAccess subject={subject} />}
    </ConsolePage>
  );
}

/** The kill switch of a person, for a user or service account. */
function PersonStop({ subject }: { readonly subject: ISubject }) {
  const inEffect = useKillSwitchesInEffect({ person: [subject.id] });
  if (subject.type === "team") return null;
  return (
    <StopButton
      target={{ scope: "person", person: { type: subject.type, id: subject.id } }}
      inEffect={inEffect.data?.find((killSwitch) => killSwitch.scope === "person")}
    />
  );
}

/** Whether the person is stopped, their decisions and their direct grants. */
function SubjectAccess({ subject }: { readonly subject: ISubject }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const inEffect = useKillSwitchesInEffect();
  const personStop = inEffect.data?.find(
    (killSwitch) => killSwitch.scope === "person" && killSwitch.person?.id === subject.id,
  );
  const mayManage = granted.has(PERMISSIONS.manageServers);
  return (
    <>
      {personStop === undefined ? null : (
        <Alert tone="danger" title={i18n.fixed(`${SUBJECT}.stoppedTitle`)}>
          {i18n.t("pages.access.decision.stoppedPerson", { reason: personStop.reason })}
        </Alert>
      )}
      {mayManage && subject.type !== "team" ? (
        <ToolDecisions subject={subject} killSwitches={inEffect.data} />
      ) : null}
      {mayManage ? <DirectGrants subject={subject} /> : null}
    </>
  );
}

/** Says that the path names no person or team. */
function SubjectMissing() {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <EmptyState
      icon={<NavigationIcon name="user" />}
      title={i18n.fixed(`${SUBJECT}.notFoundTitle`)}
      description={i18n.fixed(`${SUBJECT}.notFoundDescription`)}
      actions={
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.access)}>{i18n.fixed("pages.access.back")}</RouterLink>
        </Button>
      }
    />
  );
}
