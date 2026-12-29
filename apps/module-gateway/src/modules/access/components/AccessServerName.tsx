import type { IServer } from "@fundusstack/gateway-sdk";
import { Code, Link } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";

/**
 * A server's name linking to who has access to it, and its prefix.
 * @param props The server.
 * @returns The name and the prefix.
 */
export function AccessServerName({ server }: { readonly server: IServer }): ReactElement {
  const path = useConsolePath();
  return (
    <ProseCell>
      <Link asChild>
        <RouterLink to={path(consoleAreas.access, "servers", server.id)}>{server.name}</RouterLink>
      </Link>{" "}
      <Code>{server.prefix}</Code>
    </ProseCell>
  );
}
