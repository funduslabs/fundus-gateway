import { useTemplates } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  Fieldset,
  RadioGroup,
  RadioGroupItem,
  Spinner,
} from "@fundusstack/module-sdk/components";
import { useUsageFlow } from "@fundusstack/module-sdk";
import { useState, type ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { FeatureOffNotice } from "../../../components/FeatureOffNotice.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import { useRegisterServer } from "../hooks/useRegisterServer.ts";
import { RegistrationForm } from "./RegistrationForm.tsx";
import { ServersBreadcrumb } from "./ServersBreadcrumb.tsx";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/** The choice of "how": a template's id, or `manual`. */
const MANUAL = "manual";

/**
 * `/gateway/servers/new`: registers a server from a catalog template or given directly.
 * In a demo the page explains that this is off.
 * @returns The page.
 */
export function RegisterServerPage(): ReactElement {
  const i18n = useI18n();
  const isOff = useIsFeatureOff("connect_servers");
  return (
    <ConsolePage
      area={consoleAreas.servers}
      textKey="servers"
      title={i18n.fixed(`${REGISTER}.title`)}
      description={i18n.fixed(`${REGISTER}.description`)}
      breadcrumb={<ServersBreadcrumb current={i18n.fixed(`${REGISTER}.title`)} />}
    >
      {isOff ? <FeatureOffNotice feature="connect_servers" variant="page" /> : <RegisterServer />}
    </ConsolePage>
  );
}

/**
 * Picks how the server is registered (a catalog template, or the details
 * given directly), then the form for it. Saving sends `POST /v1/servers`
 * with an `Idempotency-Key` per set of values and opens the new server,
 * which shows what the discovery found and the next step.
 */
function RegisterServer() {
  const path = useConsolePath();
  const templates = useTemplates();
  const [how, setHow] = useState<string | undefined>(undefined);
  const flow = useUsageFlow({ flow: "register_server" });
  const register = useRegisterServer(flow);
  const template = templates.data?.find((candidate) => candidate.id === how);
  return (
    <>
      <RegisterServerHow
        templates={templates}
        how={how}
        onChoose={(value) => {
          setHow(value);
          register.reset();
        }}
      />
      {how === undefined ? null : (
        <RegistrationForm
          key={how}
          template={template}
          isPending={register.isPending}
          error={register.error}
          onInvalid={() => flow.fail()}
          onSubmit={(registration) => register.mutate(registration)}
          cancelPath={path(consoleAreas.servers)}
        />
      )}
    </>
  );
}

/** The choice of how the server is registered: a catalog template, or the details given directly. */
function RegisterServerHow({
  templates,
  how,
  onChoose,
}: {
  readonly templates: ReturnType<typeof useTemplates>;
  readonly how: string | undefined;
  readonly onChoose: (how: string) => void;
}) {
  const i18n = useI18n();
  return (
    <ConsoleSection
      title={i18n.fixed(`${REGISTER}.howTitle`)}
      description={i18n.fixed(`${REGISTER}.howDescription`)}
    >
      {templates.isPending ? <Spinner label={i18n.t(`${REGISTER}.templatesLoading`)} /> : null}
      {templates.isError ? <RegisterServerTemplatesFailed onRetry={() => void templates.refetch()} /> : null}
      <Fieldset legend={i18n.fixed(`${REGISTER}.howLegend`)}>
        <RadioGroup value={how ?? ""} onValueChange={onChoose}>
          {(templates.data ?? []).map((candidate) => (
            <RadioGroupItem
              key={candidate.id}
              value={candidate.id}
              label={i18n.t(`${REGISTER}.templateLabel`, { vendor: candidate.vendor, name: candidate.name })}
              description={`${candidate.description[i18n.language === "de" ? "de" : "en"]} ${i18n.t(
                `${REGISTER}.credentialHint.${candidate.credentialMode}`,
              )}`}
            />
          ))}
          <RadioGroupItem
            value={MANUAL}
            label={i18n.fixed(`${REGISTER}.manualLabel`)}
            description={i18n.fixed(`${REGISTER}.manualDescription`)}
          />
        </RadioGroup>
      </Fieldset>
    </ConsoleSection>
  );
}

/** Says that the templates could not be read, with the way to read them again. */
function RegisterServerTemplatesFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="warning"
      role="alert"
      title={i18n.fixed(`${REGISTER}.templatesFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.servers.retry")}
        </Button>
      }
    >
      {i18n.fixed(`${REGISTER}.templatesFailedDescription`)}
    </Alert>
  );
}
