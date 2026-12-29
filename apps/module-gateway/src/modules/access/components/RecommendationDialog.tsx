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
import type { IRecommendationDialogProps } from "../interfaces/IRecommendationDialogProps.ts";
import { recommendationRefusalKeyOf } from "../services/recommendationRefusalKeyOf.ts";
import { RecommendedTools } from "./RecommendedTools.tsx";
import { DIALOG_FORM_CLASS } from "../../../constants/DIALOG_FORM_CLASS.ts";

/** Texts of `pages.access.recommended`. */
const RECOMMENDED = "pages.access.recommended";

/**
 * "Apply" with a dialog that names the tools of the recommendation and
 * applies it to a team or user chosen there.
 * @param props The state of the dialog.
 * @returns The button and its dialog.
 */
export function RecommendationDialog({ dialog }: IRecommendationDialogProps): ReactElement {
  const i18n = useI18n();
  const { apply } = dialog;
  return (
    <Dialog open={dialog.isOpen} onOpenChange={dialog.onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary">{i18n.fixed(`${RECOMMENDED}.apply`)}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t("pages.access.grant.close")}>
        <form onSubmit={dialog.submit} noValidate className={DIALOG_FORM_CLASS}>
          <DialogHeader>
            <DialogTitle>{i18n.fixed(`${RECOMMENDED}.applyTitle`)}</DialogTitle>
            <DialogDescription>{dialog.description}</DialogDescription>
          </DialogHeader>
          <RecommendationDialogBody dialog={dialog} />
          <DialogFooter>
            <Button variant="secondary" disabled={apply.isPending} onClick={dialog.cancel}>
              {i18n.fixed("pages.access.grant.cancel")}
            </Button>
            <Button type="submit" variant="primary" isLoading={apply.isPending}>
              {i18n.fixed(`${RECOMMENDED}.applyConfirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The tools, who receives them, and why the last application failed. */
function RecommendationDialogBody({ dialog }: IRecommendationDialogProps) {
  const i18n = useI18n();
  return (
    <DialogBody className={STACK_CLASS}>
      <RecommendedTools recommendation={dialog.shown} />
      <SubjectPicker
        legend={i18n.fixed(`${RECOMMENDED}.grantee`)}
        types={["team", "user"]}
        value={dialog.subject}
        onChange={dialog.setSubject}
        error={
          dialog.isSubmitted && dialog.subject === undefined
            ? i18n.fixed("pages.access.grant.subjectRequired")
            : undefined
        }
      />
      {dialog.subject?.type === "team" ? (
        <Field
          label={i18n.fixed("pages.access.grant.includeSubteams")}
          description={i18n.fixed("pages.access.grant.includeSubteamsDescription")}
          orientation="horizontal"
          controlPlacement="start"
        >
          <Switch checked={dialog.shouldIncludeSubteams} onCheckedChange={dialog.setShouldIncludeSubteams} />
        </Field>
      ) : null}
      {dialog.apply.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${RECOMMENDED}.failedTitle`)}>
          {i18n.fixed(recommendationRefusalKeyOf(dialog.apply.error))}
        </Alert>
      ) : null}
    </DialogBody>
  );
}
