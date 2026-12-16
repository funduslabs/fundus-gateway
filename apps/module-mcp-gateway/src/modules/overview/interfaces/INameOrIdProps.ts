/** A name of the overview and the id it stands for. */
export interface INameOrIdProps {
  /** The name, or `null` where it may not be shown or the resource was removed. */
  readonly name: string | null;
  /** The id of the named resource. */
  readonly id: string;
}
