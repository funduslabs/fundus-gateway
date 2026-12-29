import type { ISettingChange } from "@fundusstack/gateway-sdk";
import { useSettingChanges } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  DataTable,
  type IDataTableColumn,
  EmptyState,
} from "@fundusstack/module-sdk/components";
import { type Dispatch, type ReactElement, type SetStateAction, useState } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";

/** Texts of `pages.settings.changes`. */
const CHANGES = "pages.settings.changes";

/** Changes per page. */
const PAGE_SIZE = 20;

/**
 * Who changed which setting, when, and from which value to which, newest first, a page at a
 * time. In a recording of the screen the changes themselves are masked.
 * @returns The section.
 */
export function SettingChanges(): ReactElement {
  const i18n = useI18n();
  // The cursors of the pages read so far; `undefined` for the first page.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const changes = useSettingChanges({ pageSize: PAGE_SIZE, ...(after === undefined ? {} : { after }) });
  return (
    <ConsoleSection title={i18n.fixed(`${CHANGES}.title`)} description={i18n.fixed(`${CHANGES}.description`)}>
      {changes.isError ? (
        <LoadFailed onRetry={() => void changes.refetch()} />
      ) : (
        <DataTable
          columns={columnsOf(i18n)}
          rows={[...(changes.data?.items ?? [])]}
          getRowId={(row) => row.id}
          caption={i18n.t(`${CHANGES}.title`)}
          isLoading={changes.isPending}
          emptyState={
            <EmptyState
              title={i18n.fixed("pages.settings.emptyTitle")}
              description={i18n.fixed("pages.settings.emptyDescription")}
            />
          }
        />
      )}
      {hasSeveralPages(cursors, changes.data?.after) ? (
        <Pager cursors={cursors} next={changes.data?.after} setCursors={setCursors} />
      ) : null}
    </ConsoleSection>
  );
}

/** The columns: when, who, the setting, the value before and after. */
function columnsOf(i18n: IConsoleI18n): IDataTableColumn<ISettingChange>[] {
  const valueOf = (isOn: boolean) => i18n.t(isOn ? `${CHANGES}.valueOn` : `${CHANGES}.valueOff`);
  return [
    {
      id: "changedAt",
      header: i18n.fixed(`${CHANGES}.columnChangedAt`),
      cell: (row) => (
        <time dateTime={row.changedAt}>
          {i18n.formatDate(row.changedAt, { dateStyle: "medium", timeStyle: "short" })}
        </time>
      ),
    },
    {
      id: "changedBy",
      header: i18n.fixed(`${CHANGES}.columnChangedBy`),
      cell: (row) => <PrincipalName principal={row.changedBy} />,
    },
    {
      id: "setting",
      header: i18n.fixed(`${CHANGES}.columnSetting`),
      cell: (row) => i18n.t(`${CHANGES}.setting.${row.setting}`),
    },
    {
      id: "previousValue",
      header: i18n.fixed(`${CHANGES}.columnPreviousValue`),
      cell: (row) => valueOf(row.previousValue),
    },
    { id: "newValue", header: i18n.fixed(`${CHANGES}.columnNewValue`), cell: (row) => valueOf(row.newValue) },
  ];
}

/** The changes could not be read; "Try again". */
function LoadFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${CHANGES}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.settings.retry")}
        </Button>
      }
    >
      {i18n.fixed("pages.settings.loadFailedDescription")}
    </Alert>
  );
}

/** "Previous page" and "Next page". */
function Pager(props: {
  readonly cursors: readonly (string | undefined)[];
  readonly next: string | undefined;
  readonly setCursors: Dispatch<SetStateAction<readonly (string | undefined)[]>>;
}) {
  const i18n = useI18n();
  return (
    <nav aria-label={i18n.t(`${CHANGES}.pages`)}>
      <Button
        variant="secondary"
        disabled={props.cursors.length === 1}
        onClick={() => props.setCursors((current) => current.slice(0, -1))}
      >
        {i18n.fixed(`${CHANGES}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={props.next === undefined}
        onClick={() => props.setCursors((current) => [...current, props.next])}
      >
        {i18n.fixed(`${CHANGES}.nextPage`)}
      </Button>
    </nav>
  );
}
