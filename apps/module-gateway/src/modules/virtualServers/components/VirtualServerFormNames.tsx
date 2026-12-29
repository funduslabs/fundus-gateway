import { Alert, DataTable, Text } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IVirtualServerFormNamesProps } from "../interfaces/IVirtualServerFormNamesProps.ts";
import { virtualServerNameColumns } from "../services/virtualServerNameColumns.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * The names clients will see of the selected tools, and which of them collide.
 * @param props The form.
 * @returns The section with the names preview.
 */
export function VirtualServerFormNames({ form }: IVirtualServerFormNamesProps): ReactElement {
  const i18n = useI18n();
  const { named, colliding } = form.tools;
  const columns = virtualServerNameColumns(i18n, colliding);
  return (
    <ConsoleSection
      title={i18n.fixed(`${FORM}.namesTitle`)}
      description={i18n.fixed(`${FORM}.namesDescription`)}
    >
      {colliding.size === 0 ? null : (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.fixed(`${FORM}.collisionsTitle`)}
          tabIndex={-1}
          data-form-error
        >
          {i18n.fixed(`${FORM}.collisionsDescription`)}
        </Alert>
      )}
      <DataTable
        columns={columns}
        rows={named}
        getRowId={(row) => row.toolId}
        caption={i18n.t(`${FORM}.namesCaption`)}
        emptyState={<Text tone="muted">{i18n.fixed(`${FORM}.namesEmpty`)}</Text>}
      />
    </ConsoleSection>
  );
}
