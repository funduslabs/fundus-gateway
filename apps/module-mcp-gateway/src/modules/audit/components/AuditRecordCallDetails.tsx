import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import {
  Badge,
  Code,
  DescriptionList,
  type IDescriptionListItem,
  Text,
} from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { DECISION_TONE } from "../constants/DECISION_TONE.ts";
import type { IAuditNames } from "../interfaces/IAuditNames.ts";
import type { IAuditRecordCallDetailsProps } from "../interfaces/IAuditRecordCallDetailsProps.ts";
import { Caller } from "./Caller.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.audit.detail`. */
const DETAIL = "pages.audit.detail";

/**
 * What was called, through which virtual server, by whom, and how it ended.
 * @param props The record whose call is described, and the names of its servers.
 * @returns The section.
 */
export function AuditRecordCallDetails({ record, names }: IAuditRecordCallDetailsProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsoleSection title={i18n.t(`${DETAIL}.callTitle`)}>
      <DescriptionList
        items={[...whatItems(i18n, record), ...whereItems(i18n, record, names), ...howItems(i18n, record)]}
      />
    </ConsoleSection>
  );
}

/**
 * An item of a value that is shown as code, none when the record has no such value.
 * @param i18n The console's texts.
 * @param key The item's key, which names its term in `pages.audit.detail` too.
 * @param value The value, `null` for none.
 * @returns The item, or none.
 */
function optional(i18n: IConsoleI18n, key: string, value: string | number | null): IDescriptionListItem[] {
  return value === null
    ? []
    : [
        {
          key,
          term: i18n.t(`${DETAIL}.${key}`),
          details: <Code className="break-all">{String(value)}</Code>,
        },
      ];
}

/** When, by whom, through which client and what was called. */
function whatItems(i18n: IConsoleI18n, record: IAuditRecord): IDescriptionListItem[] {
  return [
    {
      key: "startedAt",
      term: i18n.t(`${DETAIL}.startedAt`),
      details: (
        <time dateTime={record.startedAt}>
          {i18n.formatDate(record.startedAt, { dateStyle: "long", timeStyle: "medium" })}
        </time>
      ),
    },
    { key: "caller", term: i18n.t(`${DETAIL}.caller`), details: <Caller record={record} /> },
    {
      key: "client",
      term: i18n.t(`${DETAIL}.client`),
      details: record.client ?? <Text tone="muted">{i18n.t(`${DETAIL}.noClient`)}</Text>,
    },
    {
      key: "item",
      term: i18n.t(`${DETAIL}.item_${record.itemType}`),
      details: (
        <Code className="break-all">{record.exposedName ?? record.upstreamName ?? record.method}</Code>
      ),
    },
    {
      key: "method",
      term: i18n.t(`${DETAIL}.method`),
      details: <Code className="break-all">{record.method}</Code>,
    },
  ];
}

/** Through which virtual server and server, and the decision. */
function whereItems(i18n: IConsoleI18n, record: IAuditRecord, names: IAuditNames): IDescriptionListItem[] {
  return [
    {
      key: "virtualServer",
      term: i18n.t(`${DETAIL}.virtualServer`),
      details: names.virtualServer(record.virtualServerId) ?? (
        <Code className="break-all">{record.virtualServerId}</Code>
      ),
    },
    ...(record.serverId === null
      ? []
      : [
          {
            key: "server",
            term: i18n.t(`${DETAIL}.server`),
            details: names.server(record.serverId) ?? <Code className="break-all">{record.serverId}</Code>,
          },
        ]),
    {
      key: "decision",
      term: i18n.t(`${DETAIL}.decision`),
      details: (
        <Badge tone={DECISION_TONE[record.decision]}>
          {i18n.t(`pages.audit.decision.${record.decision}`)}
        </Badge>
      ),
    },
  ];
}

/** The permission, how it ended, with which credential and how long it took. */
function howItems(i18n: IConsoleI18n, record: IAuditRecord): IDescriptionListItem[] {
  return [
    ...optional(i18n, "permission", record.permission),
    {
      key: "outcome",
      term: i18n.t(`${DETAIL}.outcome`),
      details:
        record.outcome === null
          ? i18n.t("pages.audit.running")
          : i18n.t(`pages.audit.outcome.${record.outcome}`),
    },
    ...(record.credentialKind === null
      ? []
      : [
          {
            key: "credential",
            term: i18n.t(`${DETAIL}.credential`),
            details: i18n.t(`${DETAIL}.credentialKind.${record.credentialKind}`),
          },
        ]),
    ...(record.durationMs === null
      ? []
      : [
          {
            key: "duration",
            term: i18n.t(`${DETAIL}.duration`),
            details: i18n.t(`${DETAIL}.milliseconds`, { count: record.durationMs }),
          },
        ]),
    ...optional(i18n, "errorCode", record.errorCode),
    { key: "id", term: i18n.t(`${DETAIL}.id`), details: <Code className="break-all">{record.id}</Code> },
  ];
}
