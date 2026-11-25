/**
 * Folder name of a test under artifacts/. scripts/junit-to-html.mjs has the same function (plain JS, it runs
 * without the TypeScript loader) to link report rows to the folders; scripts/framework.check.ts keeps them equal.
 */
export function safeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'test';
}
