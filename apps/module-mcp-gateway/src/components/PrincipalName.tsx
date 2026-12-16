import { usePlatform } from "@fundusstack/module-sdk";
import { useServiceAccount, useTeam, useUser } from "@fundusstack/platform-sdk/react";
import { Code } from "@fundusstack/ui";
import { useI18n } from "../providers/i18n.tsx";

/** The tenant-wide permission of the platform that reads the directory's users, teams and service accounts. */
export const viewDirectory = "platform.view_directory";

export interface PrincipalNameProps {
  /** A server owner, an approval's requester or approver, a grant's subject: `user`, `team`, `service_account` or `system`. */
  readonly principal: { readonly type: string; readonly id: string };
}

/** The key of the kind of a principal in `console.principal`. */
export function principalKindOf(type: string): string {
  return type === "team" ? "team" : type === "service_account" ? "serviceAccount" : "user";
}

/**
 * Names a principal of the platform: "You" for the session's user, "The
 * gateway" for the gateway itself, otherwise its name from the directory
 * when the session may read it (`platform.view_directory`), else its kind
 * and id.
 */
export function PrincipalName({ principal }: PrincipalNameProps) {
  const i18n = useI18n();
  const { principal: session, permissions } = usePlatform();
  const directory =
    permissions.has(viewDirectory) && principal.type !== "system" && principal.id !== session.id;
  const idOf = (type: string) => (directory && principal.type === type ? principal.id : undefined);
  const user = useUser(idOf("user"));
  const team = useTeam(idOf("team"));
  const serviceAccount = useServiceAccount(idOf("service_account"));
  if (principal.type === "system") return <>{i18n.t("console.principal.gateway")}</>;
  if (principal.id === session.id) return <>{i18n.t("console.principal.you")}</>;
  const kind = i18n.t(`console.principal.${principalKindOf(principal.type)}`);
  const name = user.data?.displayName ?? user.data?.email ?? team.data?.name ?? serviceAccount.data?.name;
  if (name !== undefined) return <>{name}</>;
  return (
    <>
      {kind} <Code>{principal.id}</Code>
    </>
  );
}
