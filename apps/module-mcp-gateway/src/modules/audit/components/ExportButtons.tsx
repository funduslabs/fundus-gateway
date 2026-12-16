import type { AuditRecordFilter } from "@fundusstack/mcp-gateway-sdk";
import { Button } from "@fundusstack/ui";
import { useExportAuditRecords } from "../hooks/useExportAuditRecords.ts";
import type { IExportFormat } from "../interfaces/IExportFormat.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.audit.export`. */
const EXPORT = "pages.audit.export";

/**
 * Exports the filtered range as JSON lines of records or OCSF API Activity
 * events. The gateway records every export as an event
 * before it sends the first line; the file holds the calls that had ended
 * by then.
 */
export function ExportButtons({
  filter,
}: {
  readonly filter: (AuditRecordFilter & { from: string }) | undefined;
}) {
  const i18n = useI18n();
  const exported = useExportAuditRecords();
  const run = (format: IExportFormat) => {
    if (filter !== undefined) exported.mutate({ format, range: filter });
  };
  const running = exported.isPending ? exported.variables.format : undefined;
  return (
    <>
      <Button
        variant="secondary"
        disabled={filter === undefined || (exported.isPending && running !== "json")}
        isLoading={running === "json"}
        onClick={() => run("json")}
      >
        {i18n.t(`${EXPORT}.json`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={filter === undefined || (exported.isPending && running !== "ocsf")}
        isLoading={running === "ocsf"}
        onClick={() => run("ocsf")}
      >
        {i18n.t(`${EXPORT}.ocsf`)}
      </Button>
    </>
  );
}
