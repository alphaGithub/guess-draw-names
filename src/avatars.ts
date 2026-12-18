import path from 'node:path';

// Single source of truth: the browser catalog in public/avatars.js (also loadable via require).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const catalog: { id: string }[] = require(path.join(__dirname, '..', 'public', 'avatars.js'));

export const AVATAR_IDS = new Set(catalog.map((a) => a.id));

/** Returns a valid avatar id, null to clear, or throws-worthy undefined for invalid input. */
export function parseAvatar(value: unknown): string | null | undefined {
  if (value === null || value === '') return null;
  if (typeof value === 'string' && AVATAR_IDS.has(value)) return value;
  return undefined;
}
