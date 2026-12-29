import { SecretField } from "@fundusstack/module-sdk";
import { Code, DescriptionList, type IDescriptionListItem } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { FeatureOffNotice } from "../../../components/FeatureOffNotice.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IOAuthClientProps } from "../interfaces/IOAuthClientProps.ts";
import type { IServerOAuth } from "../interfaces/IServerOAuth.ts";
import { OAuthClientForm } from "./OAuthClientForm.tsx";

/** Texts of `pages.servers.credentials.oauth`. */
const OAUTH = "pages.servers.credentials.oauth";

/**
 * The OAuth client people connect their accounts with: whether an
 * administrator registered one at the provider by hand, and the form that
 * sets, changes or removes it, which is off in a demo.
 * @param props The server, its OAuth configuration and how it is saved.
 * @returns The section.
 */
export function OAuthClientSection(props: IOAuthClientProps): ReactElement {
  const i18n = useI18n();
  const isOff = useIsFeatureOff("connect_servers");
  return (
    <ConsoleSection title={i18n.fixed(`${OAUTH}.title`)} description={i18n.fixed(`${OAUTH}.description`)}>
      <DescriptionList items={[...clientItemsOf(i18n, props.oauth), ...targetItemsOf(i18n, props.oauth)]} />
      {isOff ? <FeatureOffNotice feature="connect_servers" /> : <OAuthClientForm {...props} />}
    </ConsoleSection>
  );
}

/** The client: its ID, how it authenticates and the platform secret that holds its secret; or that there is none. */
function clientItemsOf(i18n: IConsoleI18n, oauth: IServerOAuth): IDescriptionListItem[] {
  const term = i18n.fixed(`${OAUTH}.clientId`);
  if (oauth.clientId === null) return [{ key: "clientId", term, details: i18n.fixed(`${OAUTH}.noClient`) }];
  return [
    { key: "clientId", term, details: <Code>{oauth.clientId}</Code> },
    {
      key: "method",
      term: i18n.fixed(`${OAUTH}.method`),
      details: i18n.fixed(`${OAUTH}.methodName.${oauth.tokenEndpointAuthMethod ?? "none"}`),
    },
    ...(oauth.clientSecretReference === null
      ? []
      : [
          {
            key: "clientSecret",
            term: i18n.fixed(`${OAUTH}.clientSecret`),
            details: <SecretField value={oauth.clientSecretReference} />,
          },
        ]),
  ];
}

/** The issuer and the scopes, where they are set. */
function targetItemsOf(i18n: IConsoleI18n, { issuer, scopes }: IServerOAuth): IDescriptionListItem[] {
  return [
    ...(issuer === null
      ? []
      : [{ key: "issuer", term: i18n.fixed(`${OAUTH}.issuer`), details: <Code>{issuer}</Code> }]),
    ...(scopes === null
      ? []
      : [{ key: "scopes", term: i18n.fixed(`${OAUTH}.scopes`), details: <Code>{scopes.join(" ")}</Code> }]),
  ];
}
