import { Button } from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";

/**
 * The way to register a server.
 * @returns The button.
 */
export function RegisterButton(): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Button asChild variant="primary">
      <RouterLink to={path(consoleAreas.servers, "new")}>{i18n.t("pages.servers.register")}</RouterLink>
    </Button>
  );
}
