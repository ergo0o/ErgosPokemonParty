export { acceptsFormat,formatFor,TCG_FORMATS } from './tcg-formats.js';
const FORMATS = {
  catch: {
    short: Object.freeze({ durationMs: 600_000, targetPoints: 4, playable: true }),
    long: Object.freeze({ durationMs: 600_000, targetPoints: 6, playable: true })
  },
  mes: {
    standard: Object.freeze({ durationMs: 900_000, targetPoints: 3, playable: true })
  },
  tcg: {
    mini: Object.freeze({ durationMs: 900_000, deckSize: 30, playable: true }),
    standard: Object.freeze({ durationMs: 1_800_000, deckSize: 60, playable: true })
  }
};

export function multiplayerFormat(mode, variant) {
  if (typeof mode !== 'string' || typeof variant !== 'string' || !Object.hasOwn(FORMATS, mode)) return null;
  const variants = FORMATS[mode];
  return Object.hasOwn(variants, variant) ? variants[variant] : null;
}

export function isPlayableFormat(mode, variant) {
  return multiplayerFormat(mode, variant)?.playable === true;
}

// One element is one physical card. Duplicate IDs count as separate copies.
export function deckFitsFormat(mode, variant, cardIds) {
  const size = multiplayerFormat(mode, variant)?.deckSize;
  if (size === undefined || !Array.isArray(cardIds) || cardIds.length !== size) return false;
  // Iteration visits holes in sparse arrays, which are not cards.
  for (const id of cardIds) {
    if (typeof id !== 'string' || id.trim() === '' || id !== id.trim()) return false;
  }
  return true;
}
