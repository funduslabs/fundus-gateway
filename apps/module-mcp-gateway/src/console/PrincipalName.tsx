import { usePlatform } from "@funduslabs/module-sdk";
import { Code } from "@funduslabs/ui";

export interface PrincipalNameProps {
  /** A server owner, an approval's requester or approver: `user`, `team`, `service_account` or `system`. */
  readonly principal: { readonly type: string; readonly id: string };
}

/**
 * Names a principal of the platform: "You" for the session's user, "The
 * gateway" for the gateway itself, otherwise its kind and id. The console
 * has no access to the directory's names (`platform.view_directory`).
 */
export function PrincipalName({ principal }: PrincipalNameProps) {
  const { i18n, principal: session } = usePlatform();
  if (principal.type === "system") return <>{i18n.t("console.principal.gateway")}</>;
  if (principal.id === session.id) return <>{i18n.t("console.principal.you")}</>;
  return (
    <>
      {i18n.t(
        `console.principal.${principal.type === "team" ? "team" : principal.type === "service_account" ? "serviceAccount" : "user"}`,
      )}{" "}
      <Code>{principal.id}</Code>
    </>
  );
}
