/**
 * How long a handled delivery is remembered: far beyond the platform's
 * retries of one delivery. The policy `lifecycle_sweeper_age` of
 * `lifecycle_delivery` admits no younger one.
 */
export const DELIVERY_RETENTION_DAYS = 30;
