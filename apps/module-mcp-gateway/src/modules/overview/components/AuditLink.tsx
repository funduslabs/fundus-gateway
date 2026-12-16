import { Button, Code, Link } from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { type AuditLinkFilter, auditLinkOf, type OverviewRange } from "../services/overviewPeriod.ts";

/** A link into the audit explorer with the records of `range`, narrowed by `filter`. */
export function AuditLink({
  range,
  filter,
  children,
}: {
  readonly range: OverviewRange;
  readonly filter?: AuditLinkFilter;
  readonly children: ReactNode;
}) {
  const path = useConsolePath();
  return (
    <Link asChild>
      <RouterLink to={path(consoleAreas.audit)} search={auditLinkOf(range, filter)}>
        {children}
      </RouterLink>
    </Link>
  );
}

/** A name of the overview, or the id where the caller may not read the named resource or it was removed. */
export function NameOrId({ name, id }: { readonly name: string | null; readonly id: string }) {
  return name === null ? <Code>{id}</Code> : <>{name}</>;
}

/** A button that opens a detail view of the console: the way from an answer to its records. */
export function OpenButton({
  to,
  search,
  children,
}: {
  readonly to: string;
  readonly search?: Record<string, string>;
  readonly children: ReactNode;
}) {
  return (
    <Button asChild variant="secondary">
      <RouterLink to={to} {...(search === undefined ? {} : { search })}>
        {children}
      </RouterLink>
    </Button>
  );
}
