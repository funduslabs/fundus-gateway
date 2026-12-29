import { usePlatform } from "@fundusstack/module-sdk";
import { useServiceAccount, useTeam, useUser } from "@fundusstack/platform-sdk/react";
import { Code } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { VIEW_DIRECTORY } from "../constants/VIEW_DIRECTORY.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { IPrincipalNameProps } from "../interfaces/IPrincipalNameProps.ts";
import { principalKindOf } from "../services/principalKindOf.ts";

/**
 * Names a principal of the platform: "You" for the session's user, "The
 * gateway" for the gateway itself, otherwise its name from the directory
 * when the session may read it (`platform.view_directory`), else its kind
 * and id. While the name is read, only its kind.
 * @param props The principal.
 * @returns Its name.
 */
export function PrincipalName({ principal }: IPrincipalNameProps): ReactElement {
  const i18n = useI18n();
  const { principal: session, permissions } = usePlatform();
  const canReadDirectory =
    permissions.has(VIEW_DIRECTORY) && principal.type !== "system" && principal.id !== session.id;
  const { name, isLoading } = useDirectoryName(principal, canReadDirectory);
  if (principal.type === "system") return <>{i18n.fixed("console.principal.gateway")}</>;
  if (principal.id === session.id) return <>{i18n.fixed("console.principal.you")}</>;
  const kind = i18n.fixed(`console.principal.${principalKindOf(principal.type)}`);
  if (name !== undefined) return <>{name}</>;
  if (isLoading)
    return (
      <>
        {kind}
        {" …"}
      </>
    );
  return (
    <>
      {kind} <Code>{principal.id}</Code>
    </>
  );
}

/**
 * The name of a principal in the directory: a user's display name or email, a team's or a service account's name.
 * @param principal The principal.
 * @param canReadDirectory Whether the directory is read for it.
 * @returns Its name, `undefined` when it is not found or the directory is not read, and whether it is being read.
 */
function useDirectoryName(
  principal: IPrincipalNameProps["principal"],
  canReadDirectory: boolean,
): { readonly name: string | undefined; readonly isLoading: boolean } {
  const idOf = (type: string) => (canReadDirectory && principal.type === type ? principal.id : undefined);
  const user = useUser(idOf("user"));
  const team = useTeam(idOf("team"));
  const serviceAccount = useServiceAccount(idOf("service_account"));
  return {
    name: user.data?.displayName ?? user.data?.email ?? team.data?.name ?? serviceAccount.data?.name,
    isLoading: user.isLoading || team.isLoading || serviceAccount.isLoading,
  };
}
