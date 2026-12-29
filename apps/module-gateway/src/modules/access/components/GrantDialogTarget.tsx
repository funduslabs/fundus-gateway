import { Code, Fieldset, RadioGroup, RadioGroupItem } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { WHOLE_SERVER } from "../constants/WHOLE_SERVER.ts";
import { SERVER_ACCESSES } from "../constants/SERVER_ACCESSES.ts";
import type { IGrantDialogTargetProps } from "../interfaces/IGrantDialogTargetProps.ts";

/** Texts of `pages.access.grant`. */
const GRANT = "pages.access.grant";

/**
 * What a grant is on, the whole server or one of its approved tools, and
 * for the whole server what it gives.
 * @param props The state of the grant dialog and the tools it can grant.
 * @returns The fieldsets of the choice.
 */
export function GrantDialogTarget({ dialog, approved }: IGrantDialogTargetProps): ReactElement {
  const i18n = useI18n();
  return (
    <>
      <Fieldset legend={i18n.t(`${GRANT}.on`)} aria-label={i18n.t(`${GRANT}.on`)}>
        <RadioGroup aria-label={i18n.t(`${GRANT}.on`)} value={dialog.on} onValueChange={dialog.setOn}>
          <RadioGroupItem
            value={WHOLE_SERVER}
            label={i18n.fixed(`${GRANT}.wholeServer`)}
            description={i18n.fixed(`${GRANT}.wholeServerDescription`)}
          />
          {approved.map((tool) => (
            <RadioGroupItem
              key={tool.id}
              value={tool.id}
              label={<Code>{tool.exposedName}</Code>}
              {...(tool.description ? { description: tool.description } : {})}
            />
          ))}
        </RadioGroup>
      </Fieldset>
      {dialog.on === WHOLE_SERVER ? <GrantDialogTargetAccess dialog={dialog} /> : null}
    </>
  );
}

/** What a grant on the whole server gives. */
function GrantDialogTargetAccess({ dialog }: { readonly dialog: IGrantDialogTargetProps["dialog"] }) {
  const i18n = useI18n();
  return (
    <Fieldset legend={i18n.t(`${GRANT}.access`)} aria-label={i18n.t(`${GRANT}.access`)}>
      <RadioGroup
        aria-label={i18n.t(`${GRANT}.access`)}
        value={dialog.access}
        onValueChange={(value) => {
          const access = SERVER_ACCESSES.find((candidate) => candidate === value);
          if (access !== undefined) dialog.setAccess(access);
        }}
      >
        {SERVER_ACCESSES.map((value) => (
          <RadioGroupItem
            key={value}
            value={value}
            label={i18n.fixed(`pages.access.accessKind.${value}`)}
            description={i18n.fixed(`pages.access.accessKind.${value}Description`)}
          />
        ))}
      </RadioGroup>
    </Fieldset>
  );
}
