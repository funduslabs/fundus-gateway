import { useFeature, usePlatform } from "@fundusstack/module-sdk";
import type { IDemoFeatureName } from "@fundusstack/gateway-sdk/contracts";
import { Button, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCard } from "./TourCard.tsx";

/** Texts of `tour.finished`. */
const FINISHED = "tour.finished";

/** Who may invite people, a permission of the platform. */
const MANAGE_USERS = "platform.manage_users";

/**
 * The end of the tour with what to do next: explore, invite colleagues,
 * talk to us, or another tour. The contact is the one the platform names
 * where a feature is off in a demo.
 * @param props The tour.
 * @returns The card.
 */
export function TourFinished({ controls }: ITourPartProps): ReactElement {
  const i18n = useI18n();
  const { permissions } = usePlatform();
  const feature = useFeature("connect_servers" satisfies IDemoFeatureName);
  const contactUrl = feature.status === "off" ? feature.contactUrl : undefined;
  return (
    <TourCard
      title={i18n.t(`${FINISHED}.title`)}
      shouldFocus={controls.hasMoved}
      footer={
        <>
          <Button variant="primary" onClick={controls.close}>
            {i18n.fixed(`${FINISHED}.explore`)}
          </Button>
          {permissions.has(MANAGE_USERS) ? (
            <Button asChild variant="secondary">
              <RouterLink to="/organization/users" search={{ action: "invite" }}>
                {i18n.fixed(`${FINISHED}.invite`)}
              </RouterLink>
            </Button>
          ) : null}
          {contactUrl === undefined ? null : (
            <Button asChild variant="secondary">
              <a href={contactUrl} target="_blank" rel="noreferrer">
                {i18n.fixed(`${FINISHED}.talk`)}
              </a>
            </Button>
          )}
          <Button variant="ghost" onClick={controls.choose}>
            {i18n.fixed(`${FINISHED}.again`)}
          </Button>
        </>
      }
    >
      <Text>{i18n.fixed(`${FINISHED}.text`)}</Text>
    </TourCard>
  );
}
