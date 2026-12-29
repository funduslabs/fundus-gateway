import { Button } from "@fundusstack/module-sdk/components";
import { useExportAuditRecords } from "../hooks/useExportAuditRecords.ts";
import type { IExportButtonsProps } from "../interfaces/IExportButtonsProps.ts";
import type { IExportFormat } from "../interfaces/IExportFormat.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";

/** Texts of `pages.audit.export`. */
const EXPORT = "pages.audit.export";

/**
 * Exports the filtered range as JSON lines of records or OCSF API Activity
 * events. The gateway records every export as an event
 * before it sends the first line; the file holds the calls that had ended
 * by then.
 * @param props The filtered range to export.
 * @returns The buttons of both formats.
 */
export function ExportButtons({ filter }: IExportButtonsProps): ReactElement {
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
        {i18n.fixed(`${EXPORT}.json`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={filter === undefined || (exported.isPending && running !== "ocsf")}
        isLoading={running === "ocsf"}
        onClick={() => run("ocsf")}
      >
        {i18n.fixed(`${EXPORT}.ocsf`)}
      </Button>
    </>
  );
}
