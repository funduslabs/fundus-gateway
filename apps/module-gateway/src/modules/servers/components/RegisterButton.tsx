import { Button } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import type { ReactElement } from "react";

/**
 * The way to register a server.
 * @returns The button, or nothing in a demo, where `FeatureOffNotice` stands in its place.
 */
export function RegisterButton(): ReactElement | null {
  const i18n = useI18n();
  const path = useConsolePath();
  if (useIsFeatureOff("connect_servers")) return null;
  return (
    <Button asChild variant="primary">
      <RouterLink to={path(consoleAreas.servers, "new")}>{i18n.fixed("pages.servers.register")}</RouterLink>
    </Button>
  );
}
