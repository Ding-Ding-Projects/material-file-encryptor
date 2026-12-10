import path from 'node:path';
import { registryDestination } from './registry-storage.js';

/** A verification profile must never invoke the real account, registry, or Docker transport. */
export function guardLiveRegistryProvider(provider, isolated) {
  if (!isolated) return provider;
  if (!provider || typeof provider !== 'object') throw Error('Invalid registry provider.');
  const blocked = async () => { throw Error('The live registry provider is not available in verification runs.'); };
  return new Proxy(provider, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value === 'function') return blocked;
      if (value && typeof value === 'object') throw Error('The live registry provider is not available in verification runs.');
      return value;
    },
  });
}

/** Test transport is main-owned and requires the existing isolated verification profile. */
export function registryVerificationDestination({ argv, verificationMode, profile }) {
  const values = argv.filter(value => value.startsWith('--registry-test-endpoint='));
  if (!values.length) return null;
  if (values.length !== 1 || !verificationMode || typeof profile !== 'string' || !path.isAbsolute(profile))
    throw Error('Registry verification requires an isolated verification profile.');
  const endpoint = values[0].slice('--registry-test-endpoint='.length);
  const target = registryDestination({ endpoint, repository: 'verification/vault', testOnly: true });
  return Object.freeze({ endpoint: target.endpoint, testOnly: true });
}
