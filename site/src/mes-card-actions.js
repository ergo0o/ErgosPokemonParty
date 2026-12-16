// Rectangles use percentages of the complete card image: left, top, right, bottom.
const MESCardActions = (() => {
  const twoAttacks = [[6.2, 55.8, 94.7, 63.0], [6.2, 67.6, 94.7, 74.9]];
  const secondAttackWithEffect = [twoAttacks[0], [6.2, 67.6, 95.3, 80.2]];
  const oneAttack = [[6.2, 64.1, 94.7, 71.0]];
  const oneAttackWithShortEffect = [[6.2, 62.7, 95.0, 72.8]];
  const oneAttackWithLongEffect = [[6.2, 60.8, 95.3, 74.0]];

  const attacksByArtwork = {
    'Bisasam Starter': twoAttacks,
    Bisasam: twoAttacks,
    Bisaknosp: twoAttacks,
    Myrapla: oneAttackWithShortEffect,
    Duflor: oneAttackWithShortEffect,
    Owei: oneAttack,
    Kokowei: twoAttacks,
    Sichlor: oneAttackWithLongEffect,

    'Pikachu Starter': twoAttacks,
    Pikachu: twoAttacks,
    Raichu: twoAttacks,
    Magnetilo: oneAttack,
    Magneton: secondAttackWithEffect,
    Voltobal: twoAttacks,
    Lektrobal: secondAttackWithEffect,
    Elektek: twoAttacks,

    'Glumanda Starter': twoAttacks,
    Glumanda: twoAttacks,
    Glutexo: twoAttacks,
    Fukano: twoAttacks,
    Arkani: oneAttackWithLongEffect,
    Vulpix: oneAttack,
    Vulnona: oneAttack,
    Magmar: twoAttacks,

    'Schiggy Starter': twoAttacks,
    Schiggy: twoAttacks,
    Schillok: twoAttacks,
    Quapsel: oneAttack,
    Quaputzi: oneAttack,
    Karpador: oneAttack,
    Garados: [[6.2, 59.2, 95.1, 71.4], [6.2, 72.4, 94.7, 78.7]],
    Lapras: oneAttack
  };

  function attackAreas(card) {
    const artwork = card.image?.match(/^cards\/MES (.+)\.webp$/)?.[1];
    return Object.hasOwn(attacksByArtwork, artwork) ? attacksByArtwork[artwork] : [];
  }

  function areaStyle([left, top, right, bottom]) {
    return `left:${left}%;top:${top}%;right:${(100 - right).toFixed(1)}%;bottom:${(100 - bottom).toFixed(1)}%`;
  }

  function attackButtons(card, canAttack) {
    const attacks = card.attacks ?? [];
    if (!attacks.length) return '';
    const areas = attackAreas(card);
    const onCard = areas.length === attacks.length;
    const buttons = attacks.map((attack, i) => {
      const enabled = canAttack(i);
      const name = escapeStat(attack.name);
      const damage = escapeStat(attack.damage);
      const overlay = onCard ? ` class="attackHit" style="${areaStyle(areas[i])}"` : '';
      const label = `${name}, ${damage} Schaden`;
      return `<button type="button"${overlay} data-attack="${i}" aria-label="${label}" title="${enabled ? name : 'Attacke derzeit nicht möglich'}"${enabled ? '' : ' disabled'}>${onCard ? '' : label}</button>`;
    }).join('');
    return onCard ? buttons : `<div class="mesAttackChoices">${buttons}</div>`;
  }

  return { attackAreas, areaStyle, attackButtons };
})();
