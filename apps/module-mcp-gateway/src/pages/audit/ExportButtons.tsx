import type { AuditRecordFilter } from "@funduslabs/mcp-gateway-sdk";
import { useMcpGatewayClient } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import { Button } from "@funduslabs/ui";
import { useMutation } from "@tanstack/react-query";
import { saveFile } from "./saveFile.ts";

/** Texts of `pages.audit.export`. */
const EXPORT = "pages.audit.export";

/** The byte that ends each line of an export. */
const NEWLINE = 0x0a;

/** The formats of an export. */
type ExportFormat = "json" | "ocsf";

/** The name of an export's file: the format and the start of its range. */
function exportFileName(format: ExportFormat, from: string): string {
  const start = from.replaceAll(":", "-").replace(/\.\d+Z$/u, "Z");
  return `audit-records-${start}${format === "ocsf" ? ".ocsf" : ""}.jsonl`;
}

/**
 * Exports the filtered range as JSON lines of records or OCSF API Activity
 * events (ADR 0030 §4, §5). The gateway records every export as an event
 * before it sends the first line; the file holds the calls that had ended
 * by then.
 */
export function ExportButtons({
  filter,
}: {
  readonly filter: (AuditRecordFilter & { from: string }) | undefined;
}) {
  const { i18n, notifications } = usePlatform();
  const { client } = useMcpGatewayClient();
  const exported = useMutation({
    mutationFn: async ({
      format,
      range,
    }: {
      format: ExportFormat;
      range: AuditRecordFilter & { from: string };
    }) => {
      const stream = await client.auditRecords.exportRecords({ format, filter: range });
      // Kept as the bytes the gateway sent, never as one string: an export can be large.
      const chunks: Uint8Array[] = [];
      let lines = 0;
      const reader = stream.getReader();
      for (let read = await reader.read(); !read.done; read = await reader.read()) {
        chunks.push(read.value);
        for (const byte of read.value) if (byte === NEWLINE) lines += 1;
      }
      saveFile(
        new Blob(chunks as BlobPart[], { type: "application/x-ndjson" }),
        exportFileName(format, range.from),
      );
      return lines;
    },
    onSuccess: (count, { format }) =>
      notifications.toast({
        title: i18n.t(`${EXPORT}.done`, { count, format: i18n.t(`${EXPORT}.format.${format}`) }),
        tone: "success",
      }),
    onError: () => notifications.toast({ title: i18n.t(`${EXPORT}.failed`), tone: "danger" }),
  });
  const run = (format: ExportFormat) => {
    if (filter !== undefined) exported.mutate({ format, range: filter });
  };
  const running = exported.isPending ? exported.variables.format : undefined;
  return (
    <>
      <Button
        variant="secondary"
        disabled={filter === undefined || (exported.isPending && running !== "json")}
        loading={running === "json"}
        onClick={() => run("json")}
      >
        {i18n.t(`${EXPORT}.json`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={filter === undefined || (exported.isPending && running !== "ocsf")}
        loading={running === "ocsf"}
        onClick={() => run("ocsf")}
      >
        {i18n.t(`${EXPORT}.ocsf`)}
      </Button>
    </>
  );
}
