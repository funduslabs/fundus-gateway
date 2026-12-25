import type { ICreateTestPlatformArgs } from "@fundusstack/module-sdk/testing";

/** A fake gateway: the `fetch` handler of the test platform and what a test changes behind the console's back. */
export type FakeGateway = NonNullable<ICreateTestPlatformArgs["fetch"]> & {
  /**
   * The server with `prefix` lists the tool `name` with a new description,
   * as the gateway's definition check would find it: the tool
   * is `changed` and an approval request with the diff is opened.
   */
  readonly changeDefinition: (prefix: string, name: string, description: string) => void;
  /** A call of an MCP client comes in, as from another program than the console. */
  readonly receiveClientCall: () => void;
  /** Answers from now on as for this user, as another person's session would be answered. */
  readonly actAs: (principalId: string) => void;
  /** The exports answered, with their format and filters. */
  readonly exports: readonly { readonly format: string; readonly filter: Readonly<Record<string, string>> }[];
};
