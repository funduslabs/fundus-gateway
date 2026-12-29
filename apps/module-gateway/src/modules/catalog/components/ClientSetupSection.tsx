import type { IClientSetup } from "@fundusstack/gateway-sdk";
import { useClientSetup } from "@fundusstack/gateway-sdk/react";
import type { ReactElement, ReactNode } from "react";
import {
  Alert,
  Button,
  CodeBlock,
  CopyButton,
  Field,
  Input,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
} from "@fundusstack/module-sdk/components";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { CATALOG_CLIENTS } from "../constants/CATALOG_CLIENTS.ts";
import type { ICatalogClient } from "../interfaces/ICatalogClient.ts";
import type { IClientSetupSectionProps } from "../interfaces/IClientSetupSectionProps.ts";

/** Texts of `pages.catalog.setup`. */
const SETUP = "pages.catalog.setup";

/**
 * How a person connects their MCP client to a virtual server: the MCP URL,
 * and per client its install link, command and configuration, each
 * copyable. Nothing in it is secret; the client signs the person in with
 * their organisation account on its first connection.
 * @param props The virtual server whose client setup is shown.
 * @returns The section.
 */
export function ClientSetupSection({ virtualServerId, mcpUrl }: IClientSetupSectionProps): ReactElement {
  const i18n = useI18n();
  const setup = useClientSetup(virtualServerId);
  return (
    <ConsoleSection title={i18n.fixed(`${SETUP}.title`)} description={i18n.fixed(`${SETUP}.signIn`)}>
      <Field label={i18n.fixed(`${SETUP}.mcpUrl`)}>
        <Input
          readOnly
          value={setup.data?.mcpUrl ?? mcpUrl}
          spellCheck={false}
          onFocus={(event) => event.target.select()}
          trailing={<Copy value={setup.data?.mcpUrl ?? mcpUrl} label={i18n.t(`${SETUP}.copyUrl`)} />}
        />
      </Field>
      {setup.isPending ? (
        <Spinner label={i18n.t(`${SETUP}.loading`)} />
      ) : setup.isError ? (
        <SetupLoadFailed retry={() => void setup.refetch()} />
      ) : (
        <ClientSetupTabs setup={setup.data} />
      )}
    </ConsoleSection>
  );
}

/** The setup could not be read; "Try again". */
function SetupLoadFailed({ retry }: { readonly retry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${SETUP}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={retry}>
          {i18n.fixed("pages.catalog.retry")}
        </Button>
      }
    >
      {i18n.fixed(`${SETUP}.loadFailedDescription`)}
    </Alert>
  );
}

/** One tab per client. */
function ClientSetupTabs({ setup }: { readonly setup: IClientSetup }) {
  const i18n = useI18n();
  return (
    <>
      <Tabs defaultValue="claude">
        <TabsList aria-label={i18n.t(`${SETUP}.clients`)}>
          {CATALOG_CLIENTS.map((client) => (
            <TabsTrigger key={client} value={client}>
              {i18n.fixed(`${SETUP}.client.${client}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {CATALOG_CLIENTS.map((client) => (
          <TabsContent key={client} value={client} className={STACK_CLASS}>
            <ClientInstructions client={client} configuration={setup.clients[client]} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

/** One client's way in: what to do, its install link, command and configuration file. */
function ClientInstructions({
  client,
  configuration,
}: {
  readonly client: ICatalogClient;
  readonly configuration: IClientSetup["clients"][ICatalogClient];
}) {
  const i18n = useI18n();
  const config = JSON.stringify(configuration.config, null, 2);
  return (
    <>
      <Text>{i18n.fixed(`${SETUP}.how.${client}`)}</Text>
      {configuration.installUrl === null ? null : (
        <Button asChild className="self-start">
          <a href={configuration.installUrl}>{i18n.fixed(`${SETUP}.install.${client}`)}</a>
        </Button>
      )}
      {configuration.command === null ? null : (
        <CopyableCode
          label={i18n.fixed(`${SETUP}.command`)}
          copyLabel={i18n.t(`${SETUP}.copyCommand`)}
          code={configuration.command}
        />
      )}
      <CopyableCode
        label={
          configuration.configPath === null
            ? i18n.fixed(`${SETUP}.config`)
            : i18n.t(`${SETUP}.configIn`, { path: configuration.configPath })
        }
        copyLabel={i18n.t(`${SETUP}.copyConfig`)}
        code={config}
      />
    </>
  );
}

/** A labelled block of code with a copy button that says, in the console's language, what it copies. */
function CopyableCode({
  label,
  copyLabel,
  code,
}: {
  readonly label: ReactNode;
  readonly copyLabel: string;
  readonly code: string;
}) {
  return (
    <figure className="flex flex-col gap-2">
      <figcaption>
        <Text>
          {label} <Copy value={code} label={copyLabel} />
        </Text>
      </figcaption>
      <CodeBlock code={code} isCopyable={false} />
    </figure>
  );
}

/** A copy button with the console's texts. */
function Copy({ value, label }: { readonly value: string; readonly label: string }) {
  const i18n = useI18n();
  return (
    <CopyButton
      value={value}
      label={label}
      copiedLabel={i18n.t(`${SETUP}.copied`)}
      failedLabel={i18n.t(`${SETUP}.copyFailed`)}
    />
  );
}
