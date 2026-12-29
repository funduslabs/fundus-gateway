import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Code,
  CodeBlock,
  DescriptionList,
  Text,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalServerSnapshotSectionProps } from "../interfaces/IApprovalServerSnapshotSectionProps.ts";
import type { IServerSnapshot } from "../interfaces/IServerSnapshot.ts";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * A server's request: its URL, credential mode and each tool's definition, as approving pins them.
 * @param props The server's request whose snapshot is shown.
 * @returns The section.
 */
export function ApprovalServerSnapshotSection({
  snapshot,
}: IApprovalServerSnapshotSectionProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsoleSection
      title={i18n.fixed(`${DETAIL}.snapshotTitle`)}
      description={i18n.t(`${DETAIL}.snapshotDescription`, { count: snapshot.tools.length })}
    >
      <DescriptionList
        items={[
          {
            key: "url",
            term: i18n.fixed(`${DETAIL}.url`),
            details: <Code className="break-all">{snapshot.url}</Code>,
          },
          {
            key: "credentialMode",
            term: i18n.fixed(`${DETAIL}.credentialMode`),
            details: i18n.fixed(`pages.servers.credentialMode.${snapshot.credentialMode}`),
          },
        ]}
      />
      {snapshot.tools.length === 0 ? (
        <Text tone="muted">{i18n.fixed(`${DETAIL}.noTools`)}</Text>
      ) : (
        <Accordion type="multiple">
          {snapshot.tools.map((tool) => (
            <ToolItem key={tool.id} tool={tool} />
          ))}
        </Accordion>
      )}
    </ConsoleSection>
  );
}

/** One tool of the snapshot: its description and its definition. */
function ToolItem({ tool }: { readonly tool: IServerSnapshot["tools"][number] }) {
  const i18n = useI18n();
  const description = tool.definition?.["description"];
  return (
    <AccordionItem value={tool.id}>
      <AccordionTrigger>
        <Code>{tool.exposedName}</Code>
      </AccordionTrigger>
      <AccordionContent className={STACK_CLASS}>
        <Text>{typeof description === "string" ? description : i18n.fixed(`${DETAIL}.noDescription`)}</Text>
        {tool.definition === null ? (
          <Text tone="muted">{i18n.fixed(`${DETAIL}.noDefinition`)}</Text>
        ) : (
          <CodeBlock code={JSON.stringify(tool.definition, null, 2)} />
        )}
      </AccordionContent>
    </AccordionItem>
  );
}
