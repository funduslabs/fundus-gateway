import { Alert, Button, DataTable, Text } from "@fundusstack/module-sdk/components";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IServerListResultsProps } from "../interfaces/IServerListResultsProps.ts";
import { serverListColumns } from "../services/serverListColumns.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.servers`. */
const LIST = "pages.servers";

/**
 * The page of servers, or why it cannot be read.
 * @param props The query of the page.
 * @returns The table, or the alert with the way to read it again.
 */
export function ServerListResults({ servers }: IServerListResultsProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  if (servers.isError) {
    return (
      <Alert
        tone="danger"
        role="alert"
        title={i18n.fixed(`${LIST}.loadFailedTitle`)}
        actions={
          <Button variant="secondary" onClick={() => void servers.refetch()}>
            {i18n.fixed(`${LIST}.retry`)}
          </Button>
        }
      >
        {i18n.fixed(`${LIST}.loadFailedDescription`)}
      </Alert>
    );
  }
  return (
    <DataTable
      columns={serverListColumns(i18n, path)}
      rows={servers.data?.items ?? []}
      getRowId={(row) => row.id}
      caption={i18n.t(`${LIST}.title`)}
      isLoading={servers.isPending}
      emptyState={<Text tone="muted">{i18n.fixed(`${LIST}.noResults`)}</Text>}
    />
  );
}
