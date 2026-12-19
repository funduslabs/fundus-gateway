import { useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IExportAuditRecordsArgs } from "../interfaces/IExportAuditRecordsArgs.ts";
import type { IExportFormat } from "../interfaces/IExportFormat.ts";
import { blobPartOf } from "../services/blobPartOf.ts";
import { saveFile } from "../services/saveFile.ts";

/** Texts of `pages.audit.export`. */
const EXPORT = "pages.audit.export";

/** The byte that ends each line of an export. */
const NEWLINE = 0x0a;

/**
 * Counts the lines a chunk of an export ends.
 * @param chunk The chunk as the stream yielded it.
 * @returns How many newlines it holds.
 */
function newlinesIn(chunk: Uint8Array): number {
  let count = 0;
  for (const byte of chunk) if (byte === NEWLINE) count += 1;
  return count;
}

/** The name of an export's file: the format and the start of its range. */
function exportFileName(format: IExportFormat, from: string): string {
  const start = from.replaceAll(":", "-").replace(/\.\d+Z$/u, "Z");
  return `audit-records-${start}${format === "ocsf" ? ".ocsf" : ""}.jsonl`;
}

/**
 * Exports a range of the audit log in a format and saves it as a file, with
 * a toast that counts its lines. The gateway records every export as an
 * event before it sends the first line.
 * @returns The mutation that exports a range.
 */
export function useExportAuditRecords(): UseMutationResult<number, Error, IExportAuditRecordsArgs> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client } = useMcpGatewayClient();
  return useMutation({
    mutationFn: async ({ format, range }: IExportAuditRecordsArgs) => {
      const stream = valueOrThrow(await client.auditRecords.exportRecords({ format, filter: range }));
      // Kept as the bytes the gateway sent, never as one string: an export can be large.
      const chunks: BlobPart[] = [];
      let lines = 0;
      const reader = stream.getReader();
      for (let read = await reader.read(); !read.done; read = await reader.read()) {
        chunks.push(blobPartOf(read.value));
        lines += newlinesIn(read.value);
      }
      saveFile(new Blob(chunks, { type: "application/x-ndjson" }), exportFileName(format, range.from));
      return lines;
    },
    onSuccess: (count, { format }) =>
      notifications.toast({
        title: i18n.t(`${EXPORT}.done`, { count, format: i18n.t(`${EXPORT}.format.${format}`) }),
        tone: "success",
      }),
    onError: () => notifications.toast({ title: i18n.t(`${EXPORT}.failed`), tone: "danger" }),
  });
}
