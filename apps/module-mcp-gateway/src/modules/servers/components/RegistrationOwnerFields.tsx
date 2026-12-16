import { Field, Fieldset, Input, RadioGroup, RadioGroupItem } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import { TEAM_ID } from "../constants/TEAM_ID.ts";
import type { IRegistrationOwnerFieldsProps } from "../interfaces/IRegistrationOwnerFieldsProps.ts";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * The owner of the server: the session's user, or a team by its id.
 * @param props The values of the form.
 * @returns The fieldset.
 */
export function RegistrationOwnerFields({ form }: IRegistrationOwnerFieldsProps) {
  const i18n = useI18n();
  const { ownerType, teamId, submitted } = form;
  const teamError =
    submitted && ownerType === "team" && !TEAM_ID.test(teamId.trim())
      ? i18n.t(`${REGISTER}.teamInvalid`)
      : undefined;
  return (
    <Fieldset legend={i18n.t(`${REGISTER}.owner`)} description={i18n.t(`${REGISTER}.ownerDescription`)}>
      <RadioGroup value={ownerType} onValueChange={(value) => form.setOwnerType(value as "me" | "team")}>
        <RadioGroupItem value="me" label={i18n.t(`${REGISTER}.ownerMe`)} />
        <RadioGroupItem value="team" label={i18n.t(`${REGISTER}.ownerTeam`)} />
      </RadioGroup>
      {ownerType === "team" ? (
        <Field
          label={i18n.t(`${REGISTER}.teamId`)}
          description={i18n.t(`${REGISTER}.teamIdDescription`)}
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
