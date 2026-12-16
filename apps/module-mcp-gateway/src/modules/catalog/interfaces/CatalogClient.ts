import type { catalogClients } from "../constants/catalogClients.ts";

/** A client of a setup. */
export type CatalogClient = (typeof catalogClients)[number];
