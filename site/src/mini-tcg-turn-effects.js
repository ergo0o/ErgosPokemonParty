export function applyMiniTurnEffect(subject, kind, turn, { source, amount = 0, stack = false, attackIndex } = {}) {
  const effects = subject.turnEffects ??= [];
  const existing = effects.find(effect => effect.kind === kind && effect.turn === turn && effect.source === source && effect.attackIndex === attackIndex);
  if (existing) {
    existing.amount = stack ? existing.amount + amount : Math.max(existing.amount, amount);
  } else {
    effects.push({ kind, turn, source, amount, ...(attackIndex === undefined ? {} : { attackIndex }) });
  }
}

export function miniTurnEffects(subject, turn) {
  return subject?.turnEffects?.filter(effect => effect.turn === turn) ?? [];
}

export function hasMiniTurnEffect(subject, kind, turn) {
  return subject?.turnEffects?.some(effect => effect.kind === kind && effect.turn === turn) ?? false;
}

export function miniAttackLocked(unit, attackIndex, turn) {
  return miniTurnEffects(unit, turn).some(effect => effect.kind === 'attackLock' &&
    (effect.attackIndex === undefined || effect.attackIndex === attackIndex));
}

export function miniTurnEffectAmount(subject, kind, turn) {
  return miniTurnEffects(subject, turn).reduce((sum, effect) => sum + (effect.kind === kind ? effect.amount : 0), 0);
}

export function expireMiniTurnEffects(subject, turn) {
  if (subject.turnEffects) subject.turnEffects = subject.turnEffects.filter(effect => effect.turn >= turn);
}
