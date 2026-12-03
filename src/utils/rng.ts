/**
 * 純函式確定性種子亂數器（React StrictMode 安全，可完整重現同一場賽季）
 */

export interface SeededRng {
  next: () => number;
  getStep: () => number;
}

const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRandomSeed(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
  }
  return out;
}

export function normalizeSeed(input: string): string {
  const trimmed = input.trim().toUpperCase();
  return trimmed.length > 0 ? trimmed.slice(0, 16) : generateRandomSeed(6);
}

function hashStringToUint32(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 給定 (seed, step) 永遠回傳一致的 [0, 1) 亂數 */
function valueAtStep(seedHash: number, step: number): number {
  let t = (seedHash + Math.imul(step + 1, 0x6d2b79f5)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createSeededRng(seed: string, startStep = 0): SeededRng {
  const seedHash = hashStringToUint32(seed || 'DIAMOND_GAMBIT');
  let step = startStep;
  return {
    next: () => {
      const v = valueAtStep(seedHash, step);
      step += 1;
      return v;
    },
    getStep: () => step,
  };
}

export function seededShuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
