import { Field, Fieldset, Input, RadioGroup, RadioGroupItem } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { TEAM_ID } from "../constants/TEAM_ID.ts";
import type { IRegistrationOwnerFieldsProps } from "../interfaces/IRegistrationOwnerFieldsProps.ts";
import type { ReactElement } from "react";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * The owner of the server: the session's user, or a team by its id.
 * @param props The values of the form.
 * @returns The fieldset.
 */
export function RegistrationOwnerFields({ form }: IRegistrationOwnerFieldsProps): ReactElement {
  const i18n = useI18n();
  const { ownerType, teamId, isSubmitted } = form;
  const teamError =
    isSubmitted && ownerType === "team" && !TEAM_ID.test(teamId.trim())
      ? i18n.fixed(`${REGISTER}.teamInvalid`)
      : undefined;
  return (
    <Fieldset
      legend={i18n.fixed(`${REGISTER}.owner`)}
      description={i18n.fixed(`${REGISTER}.ownerDescription`)}
    >
      <RadioGroup
        value={ownerType}
        onValueChange={(value) => {
          if (value === "me" || value === "team") form.setOwnerType(value);
        }}
      >
        <RadioGroupItem value="me" label={i18n.fixed(`${REGISTER}.ownerMe`)} />
        <RadioGroupItem value="team" label={i18n.fixed(`${REGISTER}.ownerTeam`)} />
      </RadioGroup>
      {ownerType === "team" ? (
        <Field
          label={i18n.fixed(`${REGISTER}.teamId`)}
          description={i18n.fixed(`${REGISTER}.teamIdDescription`)}
          error={teamError}
          required
        >
          <Input
            value={teamId}
            maxLength={36}
            spellCheck={false}
            onChange={(event) => form.setTeamId(event.target.value)}
          />
        </Field>
      ) : null}
    </Fieldset>
  );
}
