export const miniSpecialConditions = [
  { key: 'poison', name: 'Vergiftet', symbol: '☠' },
  { key: 'burn', name: 'Verbrannt', symbol: '♨' },
  { key: 'asleep', name: 'Schläft', symbol: 'Zz' },
  { key: 'paralyzed', name: 'Paralysiert', symbol: 'ϟ' },
  { key: 'confused', name: 'Verwirrt', symbol: '?' },
];

const exclusiveConditions = ['asleep', 'paralyzed', 'confused'];

export function applyMiniCondition(unit, condition, turn) {
  if (!miniSpecialConditions.some(({ key }) => key === condition)) throw new RangeError('Unknown Pokémon condition');
  if (exclusiveConditions.includes(condition)) {
    for (const key of exclusiveConditions) delete unit[key];
    delete unit.paralyzedTurn;
  }
  unit[condition] = true;
  if (condition === 'paralyzed') unit.paralyzedTurn = turn;
}

export function clearMiniConditions(unit) {
  for (const { key } of miniSpecialConditions) delete unit[key];
  delete unit.paralyzedTurn;
}

export function canAttackOrRetreat(unit) {
  return !unit.asleep && !unit.paralyzed;
}

export function checkMiniConditions(activeUnits, turn, currentPlayer, heads, onDamage = () => {}, poisonDamage = () => 10) {
  const units = Array.isArray(activeUnits) ? activeUnits : [activeUnits];
  for (const unit of units.filter(unit => unit.poison)) {
    const damage=poisonDamage(unit);
    unit.damage += damage;
    onDamage('poison', damage, unit);
  }
  for (const unit of units.filter(unit => unit.burn)) {
    unit.damage += 20;
    onDamage('burn', 20, unit);
    if (heads('burn', unit)) delete unit.burn;
  }
  for (const unit of units.filter(unit => unit.asleep)) {
    if (heads('sleep', unit)) delete unit.asleep;
  }
  for (const unit of units.filter(unit => unit.paralyzed && unit.owner === currentPlayer && turn > unit.paralyzedTurn)) {
    delete unit.paralyzed;
    delete unit.paralyzedTurn;
  }
}
