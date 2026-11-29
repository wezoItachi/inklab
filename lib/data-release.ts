import databaseManifest from '../database/manifest.json' with { type: 'json' };

/** Lightweight public release identity for UI labels and persisted state. */
export const DATA_VERSION = databaseManifest.gameVersion;
export const COMPATIBLE_CLIENT_VERSION =
  databaseManifest.compatibleClientVersion;
export const DATA_UPDATED_AT = databaseManifest.updatedAt;
