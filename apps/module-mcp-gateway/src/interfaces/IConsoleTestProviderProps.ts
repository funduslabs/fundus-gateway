import type { ICreateTestPlatformArgs, ITestPlatform } from "@fundusstack/module-sdk/testing";
import type { ReactNode } from "react";

/** The props of `ConsoleTestProvider`: the test platform or its arguments, the path and the page. */
export type IConsoleTestProviderProps = Omit<ICreateTestPlatformArgs, "module"> & {
  /** A test platform of `createTestPlatform`; otherwise one is created from the options. */
  readonly platform?: ITestPlatform;
  /** Where the router starts, with its search parameters; `/` by default. */
  readonly initialPath?: string;
  /** The page. */
  readonly children?: ReactNode;
};
