/** GSPL Object ID Generation — Content-addressed, deterministic identity */
import { createHash } from 'node:crypto';
import type { GSPLObjectId } from './types.js';

export function createGSPLObjectId(input: string): GSPLObjectId {
  const hash = createHash('sha256').update(input).digest('hex').slice(0, 16);
  return `gsp:${hash}` as GSPLObjectId;
}

export function generateUUID(): GSPLObjectId {
  const uuid = crypto.randomUUID();
  return `gsp:${uuid}` as GSPLObjectId;
}

export function isValidGSPLObjectId(id: unknown): id is GSPLObjectId {
  return typeof id === 'string' && id.startsWith('gsp:');
}

export function assertGSPLObjectId(id: string): GSPLObjectId {
  if (!id.startsWith('gsp:')) {
    throw new Error(`Invalid GSPLObjectId: must start with "gsp:", got "${id}"`);
  }
  return id as GSPLObjectId;
}
