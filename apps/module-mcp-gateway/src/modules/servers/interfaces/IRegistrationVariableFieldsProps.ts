import type { ITemplate } from "@fundusstack/mcp-gateway-sdk";
import type { IRegistrationForm } from "./IRegistrationForm.ts";
import type { IRegistrationRefusal } from "./IRegistrationRefusal.ts";

/** The values of the registration form, the template it registers from, and a refusal. */
export interface IRegistrationVariableFieldsProps {
  /** The values of the form and their setters. */
  readonly form: IRegistrationForm;
  /** The template to register from; without it the server is given directly. */
  readonly template: ITemplate | undefined;
  /** The refusal of the last registration, shown at the field it concerns. */
  readonly refusal: IRegistrationRefusal | undefined;
}
