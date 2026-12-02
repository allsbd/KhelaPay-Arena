import { GameRoom } from '../types';

const NESTED_ARRAY_KEY = '__fsNestedArray';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Firestore forbids nested arrays (arrays directly containing arrays) as well as
 * undefined and non-finite numeric values. This losslessly wraps nested arrays
 * inside `{ __fsNestedArray: [...] }` objects so multiplayer game states with
 * 2D/3D structures (hands, Ludo tokens, Hazari trios, dice rolls) persist cleanly.
 */
export function encodeFirestoreValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const encodedItem = encodeFirestoreValue(item);
      if (Array.isArray(encodedItem)) {
        return { [NESTED_ARRAY_KEY]: encodedItem };
      }
      return encodedItem;
    });
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      out[k] = encodeFirestoreValue(v);
    }
    return out;
  }
  return value;
}

export function decodeFirestoreValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => decodeFirestoreValue(item));
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === NESTED_ARRAY_KEY && Array.isArray(value[NESTED_ARRAY_KEY])) {
      return (value[NESTED_ARRAY_KEY] as unknown[]).map((item) => decodeFirestoreValue(item));
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return value;
}

export function encodeFirestoreGameState(state: Record<string, unknown>): Record<string, unknown> {
  const encoded = encodeFirestoreValue(state || {});
  return isPlainObject(encoded) ? encoded : {};
}

export function decodeFirestoreGameState(state: unknown): Record<string, unknown> {
  if (!state || typeof state !== 'object') return {};
  const decoded = decodeFirestoreValue(state);
  return isPlainObject(decoded) ? decoded : {};
}

export function normalizeGameRoom(room: GameRoom): GameRoom {
  return {
    ...room,
    gameState: decodeFirestoreGameState(room.gameState)
  };
}
