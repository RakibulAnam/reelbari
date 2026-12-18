/**
 * The kit catalogue (MASTER Phase 0 item 1): typed records for every part, a registry, and the queries the
 * director uses (by kind, tags, era, culture, style, licence). See record.ts for the record, era.ts for the era
 * filter, engine.ts for the engine's own parts, registry.ts for the queries.
 */
export * from "./record";
export * from "./era";
export { engineRecords } from "./engine";
export { KitRegistry, kit, queryForShot, shotEra, type KitQuery } from "./registry";
