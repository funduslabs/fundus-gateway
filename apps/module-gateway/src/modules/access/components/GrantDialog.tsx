import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  Switch,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { SubjectPicker } from "../../../components/SubjectPicker.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useGrantDialog } from "../hooks/useGrantDialog.ts";
import type { IGrantDialog } from "../interfaces/IGrantDialog.ts";
import type { IGrantDialogProps } from "../interfaces/IGrantDialogProps.ts";
import { grantRefusalKeyOf } from "../services/grantRefusalKeyOf.ts";
import { GrantDialogTarget } from "./GrantDialogTarget.tsx";
import { DIALOG_FORM_CLASS } from "../../../constants/DIALOG_FORM_CLASS.ts";

/** Texts of `pages.access.grant`. */
const GRANT = "pages.access.grant";

/**
 * Grants a user, team or service account access to the server or to one of
 * its tools (`gateway.manage_servers`). A grant on the server's tools
 * covers tools approved later too; a team grant reaches its direct members,
 * with "include subteams" those of its subteams as well. The request names
 * an `Idempotency-Key`, so a retry grants once.
 * @param props The server, its tools and the tool chosen at first.
 * @returns The button and its dialog.
 */
export function GrantDialog({ server, tools, toolId }: IGrantDialogProps): ReactElement {
  const i18n = useI18n();
  const dialog = useGrantDialog(server, toolId);
  const { grant } = dialog;
  return (
    <Dialog open={dialog.isOpen} onOpenChange={dialog.onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="primary">{i18n.fixed(`${GRANT}.open`)}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${GRANT}.close`)}>
        <form onSubmit={dialog.submit} noValidate className={DIALOG_FORM_CLASS}>
          <DialogHeader>
            <DialogTitle>{i18n.t(`${GRANT}.title`, { name: server.name })}</DialogTitle>
            <DialogDescription>{i18n.fixed(`${GRANT}.description`)}</DialogDescription>
          </DialogHeader>
          <DialogBody className={STACK_CLASS}>
            <GrantDialogRecipient dialog={dialog} />
            <GrantDialogTarget
              dialog={dialog}
              approved={tools.filter((tool) => tool.status === "approved")}
            />
            {grant.isError ? (
              <Alert tone="danger" role="alert" title={i18n.fixed(`${GRANT}.failedTitle`)}>
                {i18n.fixed(grantRefusalKeyOf(grant.error))}
              </Alert>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" disabled={grant.isPending} onClick={dialog.cancel}>
              {i18n.fixed(`${GRANT}.cancel`)}
            </Button>
            <Button type="submit" variant="primary" isLoading={grant.isPending}>
              {i18n.fixed(`${GRANT}.confirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Who receives the access, and for a team whether its subteams do too. */
function GrantDialogRecipient({ dialog }: { readonly dialog: IGrantDialog }) {
  const i18n = useI18n();
  return (
    <>
      <SubjectPicker
        legend={i18n.fixed(`${GRANT}.subject`)}
        types={["team", "user", "service_account"]}
        value={dialog.subject}
        onChange={dialog.setSubject}
        error={
          dialog.isSubmitted && dialog.subject === undefined
            ? i18n.fixed(`${GRANT}.subjectRequired`)
            : undefined
        }
      />
      {dialog.subject?.type === "team" ? (
        <Field
          label={i18n.fixed(`${GRANT}.includeSubteams`)}
          description={i18n.fixed(`${GRANT}.includeSubteamsDescription`)}
          orientation="horizontal"
          controlPlacement="start"
        >
          <Switch checked={dialog.shouldIncludeSubteams} onCheckedChange={dialog.setShouldIncludeSubteams} />
        </Field>
      ) : null}
    </>
  );
}
