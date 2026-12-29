import type { IServerRegistration, ITemplate } from "@fundusstack/gateway-sdk";

/** What the registration form registers from, the state of its request, and what it does. */
export interface IRegistrationFormProps {
  /** The template to register from; without it the server is given directly. */
  readonly template: ITemplate | undefined;
  /** Whether the registration is being sent. */
  readonly isPending: boolean;
  /** The error of the last registration, if it was refused. */
  readonly error: unknown;
  /** Sends the registration. */
  readonly onSubmit: (registration: IServerRegistration) => void;
  /** Called when the form is submitted with values its check refuses. */
  readonly onInvalid: () => void;
  /** The path the cancel button leads to. */
  readonly cancelPath: string;
}
