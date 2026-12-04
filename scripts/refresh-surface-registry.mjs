// Reconciles contracts/surface-registry.json with the surfaces the repository actually has.
//
// The registry lists every concrete surface (desktop views and documents, website routes and articles, extension
// panels) and the feature families each one owes. New articles, documents and views appear whenever a feature lands,
// so this script adds the surfaces that exist but are not registered, drops the ones that no longer exist, refreshes
// family, route, owner and selector from the discovered identity, and sets the shared template to the required
// feature list. It never creates or edits a proof: an existing proof map is carried over unchanged, a new surface
// starts with an empty one, and a surface that disappears while it still carries a proof stops the refresh.
//
// Usage: node scripts/refresh-surface-registry.mjs [--check]
//   --check  exits non-zero when the registry is stale, without writing it.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TEMPLATE = 'required-families';

/** Pure reconciliation. Returns the refreshed registry and a summary of what changed. */
export function reconcileSurfaceRegistry(registry, discovered, requiredIds) {
  if (!registry || registry.schemaVersion !== 1 || !Array.isArray(registry.surfaces)) throw new Error('Invalid surface registry.');
  if (!Array.isArray(discovered) || !discovered.length) throw new Error('No discovered surfaces were supplied.');
  if (!Array.isArray(requiredIds) || !requiredIds.length || new Set(requiredIds).size !== requiredIds.length) throw new Error('A unique required feature list is needed.');
  const current = new Map(registry.surfaces.map(surface => [surface.id, surface]));
  const wanted = new Map(discovered.map(surface => [surface.id, surface]));
  const removed = [], added = [];
  for (const [id, surface] of current) {
    if (wanted.has(id)) continue;
    if (surface.proofs && Object.keys(surface.proofs).length) throw new Error(`Surface ${id} no longer exists but still carries proofs; reconcile it by hand.`);
    removed.push(id);
  }
  const required = new Set(requiredIds);
  const surfaces = discovered.map(identity => {
    const existing = current.get(identity.id);
    if (!existing) added.push(identity.id);
    const proofs = existing?.proofs && typeof existing.proofs === 'object' ? existing.proofs : {};
    for (const id of Object.keys(proofs)) if (!required.has(id)) throw new Error(`Surface ${identity.id} carries a proof for ${id}, which is no longer a required feature.`);
    return { id: identity.id, family: identity.family, route: identity.route, owner: identity.owner, selector: identity.selector, template: existing?.template || TEMPLATE, proofs };
  });
  const templates = { ...registry.templates, [TEMPLATE]: { features: [...requiredIds] } };
  return { registry: { ...registry, templates, surfaces }, added, removed };
}

export async function refreshSurfaceRegistry(root, { check = false } = {}) {
  const file = path.join(root, 'contracts/surface-registry.json');
  const original = await fs.readFile(file, 'utf8');
  const { discoverFeatureSurfaces } = await import(pathToFileURL(path.join(root, 'src/features/documentation/feature-delivery.mjs')).href);
  const { REQUIRED_FEATURE_IDS } = await import(pathToFileURL(path.join(root, 'src/features/documentation/required-features.mjs')).href);
  const discovered = await discoverFeatureSurfaces(root);
  const result = reconcileSurfaceRegistry(JSON.parse(original), discovered, REQUIRED_FEATURE_IDS);
  const text = JSON.stringify(result.registry, null, 2) + '\n';
  const stale = original.replaceAll('\r\n', '\n') !== text;
  if (check && stale) throw new Error(`Surface registry is stale (${result.added.length} to add, ${result.removed.length} to remove). Run node scripts/refresh-surface-registry.mjs.`);
  if (!check && stale) await fs.writeFile(file, text);
  return { surfaces: result.registry.surfaces.length, added: result.added.length, removed: result.removed.length, families: REQUIRED_FEATURE_IDS.length, written: !check && stale };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  try { console.log(JSON.stringify(await refreshSurfaceRegistry(root, { check: process.argv.includes('--check') }))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
