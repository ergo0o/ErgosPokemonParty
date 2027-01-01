// Matchup-specific starting preferences; hypotheses, not measured win rates.
// Rows are own deck, columns opponent. F = first, S = second.
export const STANDARD_START = Object.freeze({
 'dragapult-hammers': 'first', 'alakazam-clefairy': 'first', 'basic-box': 'situational',
 'slowking': 'situational', 'mega-excadrill': 'second', 'ns-zoroark': 'first',
 'hydrapple': 'first', 'mega-lucario': 'first', 'crustle':'second', 'dragapult-blaziken':'first', 'tera-box':'first', 'ghost-arsenal':'second',
});
export const MATCHUP_ORDER=['dragapult-hammers','alakazam-clefairy','basic-box','slowking','mega-excadrill','ns-zoroark','hydrapple','mega-lucario'];
export const MATCHUP_START=Object.freeze({
 'dragapult-hammers': 'FSSFFSFS', // item lock versus Poffin/ball engines; evolution race versus other decks
 'alakazam-clefairy': 'FFFFFFFF', // early evolution and draw engine
 'basic-box':        'SSSSSFFS', // paired gauntlet favors first vs Zoroark and Hydrapple; other preferences retained
 'slowking':         'FFFFSFFF', // stage-one evolution before pressure; setup versus slower metal engine
 'mega-excadrill':   'SFFFFSFF', // Family Call going second, otherwise earlier Metang
 'ns-zoroark':      'FFSFFFFF', // early Trade, item lock versus basic box
 'hydrapple':       'FFFFFFFF', // Forest and both evolution lines
 'mega-lucario':    'FFFFFFFS', // evolution race; mirror Solrock turn-one pressure
});
export function standardPrefersFirst(own, opponent){
 const i=MATCHUP_ORDER.indexOf(opponent);
 if(own==='dragapult-blaziken'&&['dragapult-hammers','dragapult-blaziken'].includes(opponent))return false;
 if(i>=0&&MATCHUP_START[own])return MATCHUP_START[own][i]==='F';
 return STANDARD_START[own]!=='second';
}
