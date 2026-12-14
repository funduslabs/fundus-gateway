/**
 * The PostgreSQL setting that marks a transaction of the definition
 * checker, the only code that reads the check schedule of every tenant. Set with `SET LOCAL` semantics by
 * `withDefinitionCheckerTransaction`.
 */
export const definitionCheckerSetting = "app.definition_checker";
