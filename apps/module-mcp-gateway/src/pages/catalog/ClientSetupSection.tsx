import type { ClientSetup } from "@funduslabs/mcp-gateway-sdk";
import { useClientSetup } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import {
  Alert,
  Button,
  CodeBlock,
  CopyButton,
  Field,
  Input,
  PageSection,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
} from "@funduslabs/ui";

/** Texts of `pages.catalog.setup`. */
const SETUP = "pages.catalog.setup";

/** The clients of a setup, in the order of their tabs. */
const CLIENTS = [
  "claude",
  "cursor",
  "vscode",
  "generic",
] as const satisfies readonly (keyof ClientSetup["clients"])[];

/**
 * How a person connects their MCP client to a virtual server: the MCP URL,
 * and per client its install link, command and configuration, each
 * copyable. Nothing in it is secret; the client signs the person in with
 * their organisation account on its first connection (ADR 0021).
 */
export function ClientSetupSection({
  virtualServerId,
  mcpUrl,
}: {
  readonly virtualServerId: string;
  /** The MCP URL of the catalog's virtual server, shown even when the setup cannot be read. */
  readonly mcpUrl: string;
}) {
  const { i18n } = usePlatform();
  const setup = useClientSetup(virtualServerId);
  return (
    <PageSection title={i18n.t(`${SETUP}.title`)} description={i18n.t(`${SETUP}.signIn`)}>
      <Field label={i18n.t(`${SETUP}.mcpUrl`)}>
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
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${SETUP}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void setup.refetch()}>
              {i18n.t("pages.catalog.retry")}
            </Button>
          }
        >
          {i18n.t(`${SETUP}.loadFailedDescription`)}
        </Alert>
      ) : (
        <ClientSetupTabs setup={setup.data} />
      )}
    </PageSection>
  );
}

function ClientSetupTabs({ setup }: { readonly setup: ClientSetup }) {
  const { i18n } = usePlatform();
  return (
    <>
      <Tabs defaultValue="claude">
        <TabsList aria-label={i18n.t(`${SETUP}.clients`)}>
          {CLIENTS.map((client) => (
            <TabsTrigger key={client} value={client}>
              {i18n.t(`${SETUP}.client.${client}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {CLIENTS.map((client) => (
          <TabsContent key={client} value={client}>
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
  readonly client: (typeof CLIENTS)[number];
  readonly configuration: ClientSetup["clients"][(typeof CLIENTS)[number]];
}) {
  const { i18n } = usePlatform();
  const config = JSON.stringify(configuration.config, null, 2);
  return (
    <>
      <Text>{i18n.t(`${SETUP}.how.${client}`)}</Text>
      {configuration.installUrl === null ? null : (
        <Button asChild>
          <a href={configuration.installUrl}>{i18n.t(`${SETUP}.install.${client}`)}</a>
        </Button>
      )}
      {configuration.command === null ? null : (
        <CopyableCode
          label={i18n.t(`${SETUP}.command`)}
          copyLabel={i18n.t(`${SETUP}.copyCommand`)}
          code={configuration.command}
        />
      )}
      <CopyableCode
        label={
          configuration.configPath === null
            ? i18n.t(`${SETUP}.config`)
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
  readonly label: string;
  readonly copyLabel: string;
  readonly code: string;
}) {
  return (
    <figure>
      <figcaption>
        <Text>
          {label} <Copy value={code} label={copyLabel} />
        </Text>
      </figcaption>
      <CodeBlock code={code} copyable={false} />
    </figure>
  );
}

/** A copy button with the console's texts. */
function Copy({ value, label }: { readonly value: string; readonly label: string }) {
  const { i18n } = usePlatform();
  return (
    <CopyButton
      value={value}
      label={label}
      copiedLabel={i18n.t(`${SETUP}.copied`)}
      failedLabel={i18n.t(`${SETUP}.copyFailed`)}
    />
  );
}
