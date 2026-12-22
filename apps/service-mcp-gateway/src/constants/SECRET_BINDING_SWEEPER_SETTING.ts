/**
 * The PostgreSQL setting that marks a transaction of the sweeper of secret
 * bindings, which reads the ids of every tenant with a gateway. Set with
 * `SET LOCAL` semantics by `withSecretBindingSweeperTransaction`.
 */
export const SECRET_BINDING_SWEEPER_SETTING = "app.secret_binding_sweeper";
