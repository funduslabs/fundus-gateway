import { Link } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import type { IAuditLinkProps } from "../interfaces/IAuditLinkProps.ts";
import { auditLinkOf } from "../services/auditLinkOf.ts";
import type { ReactElement } from "react";

/**
 * A link into the audit explorer with the records of `range`, narrowed by `filter`.
 * @param props The range, the filter and the text of the link.
 * @returns The link.
 */
export function AuditLink({ range, filter, children }: IAuditLinkProps): ReactElement {
  const path = useConsolePath();
  return (
    <Link asChild>
      <RouterLink to={path(consoleAreas.audit)} search={auditLinkOf(range, filter)}>
        {children}
      </RouterLink>
    </Link>
  );
}
