import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {historicalDecisionScore} from '../site/src/historical-opponent.js';
import {HISTORICAL_TRAINING_DECKS as decks} from '../site/src/historical-training.js';
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
function fixture(deckId,active,extra={},foe={}){
 const m=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:()=>.1,tutorialScenario:{turn:4,players:[
 {active,bench:[],hand:[],discard:[],deck:Array(10).fill('SVI/194'),prizes:Array(6).fill('SVE/5'),lostZone:[],...extra},
 {active:mon('LOR/130'),bench:[],hand:[],deck:Array(10).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[],...foe}
 ]}});
 // Tutorial fixture only: activate the same historical decision scorer as a real local game.
 m.state.historical=true;m.state.players[0].deckId=deckId;return m;
}
const ai=m=>m.decision.options[chooseMiniTcgAction(m.state,m.decision,'pro')];
const play=(m,fn)=>{const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);};
test('Arceus optional acceleration pass cannot crash when the selected attack permits zero targets',()=>{
 for(const [ids,first,n] of [[['palkia-ice-rider','arceus-armarouge'],0,251800],[['arceus-armarouge','pidgeot-control'],1,281900]]){
  const m=createMiniTcgMatch(ids,{format:'standard',historical:true,random:seed(n),first});let turns=0;
  while(m.decision&&turns++<2500)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
  assert.ok(m.state.result,ids.join(' / '));
  for(const p of m.state.players){const c={};for(const id of [...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])])c[id]=(c[id]??0)+1;assert.deepEqual(c,decks.find(d=>d.id===p.deckId).cards);}
 }
});
test('Mirage Gate prefers a missing attack energy and fails search instead of wasting it',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/131',['SVE/1','SVE/5']),{lostZone:Array(12).fill('SVI/194'),hand:['LOR/163'],deck:['SVI/194','SVE/3','SVE/1','SVI/194'],bench:[mon('LOR/79')]});
 play(m,a=>a.kind==='play'&&a.card==='LOR/163');
 const p=m.state.players[0];assert.equal(ai(m).kind,'card');m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).target,p.active);m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).kind,'pass');
});
test('Lost Mine does not repeatedly select a Jirachi-protected benched target',()=>{
 const m=fixture('lost-box-sablezard',mon('LOR/70',['SVE/5']),{lostZone:Array(10).fill('SVI/194')},{active:mon('LOR/130'),bench:[mon('PAR/126'),mon('LOR/79',[],{damage:60})]});
 play(m,a=>a.kind==='attack');const target=m.state.players[1].active;
 for(let i=0;i<12&&m.decision?.prompt==='spreadCounter';i++){assert.equal(ai(m).target,target);m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));}
 assert.equal(target.damage,120);
});
test('Giratina chooses Star Requiem over lost impact against a damage-immune final prize',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/131',['SVE/1','SVE/5','SVE/3']),{lostZone:Array(10).fill('SVI/194'),prizes:['SVE/5']},{active:mon('PAL/97')});
 assert.equal(ai(m).attack?.name,'Star Requiem');
});
test('Toolbox does not replace an energized Zoroark after attachment with an attacker that cannot attack',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103',['BRS/151']),{discard:['PGO/20'],hand:['PAL/192'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/130'),prizes:['SVE/5']});m.state.attached=true;
 assert.notEqual(ai(m).kind,'ability');assert.equal(ai(m).kind,'attack');
});
test('Control recognizes Lost Mine as a threat instead of gusting a charged Sableye',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{hand:['PAL/172']},{active:mon('LOR/130'),bench:[mon('LOR/70',['SVE/5']),mon('LOR/79')],lostZone:Array(10).fill('SVI/194')});
 const [p,q]=m.state.players;const d={prompt:'gust',player:0};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'target',target:q.bench[1]})>historicalDecisionScore(m.state,d,{kind:'target',target:q.bench[0]}));
});

test('Mirage Gate may take the final deck card if it enables an immediate winning attack',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/131',['SVE/1']),{lostZone:Array(10).fill('SVI/194'),hand:['LOR/163'],deck:['SVI/194','SVE/5'],prizes:['SVE/5']},{active:mon('PAL/97')});
 assert.equal(ai(m).card,'LOR/163');play(m,a=>a.card==='LOR/163'&&a.kind==='play');
 assert.equal(ai(m).card,'SVE/5');m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 while(m.decision?.prompt!=='action')m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).attack?.name,'Star Requiem');
});

test('Gholdengo takes the final prize rather than drawing unnecessary cards near deckout',()=>{
 const m=fixture('gholdengo',mon('PAR/139',['SVE/8']),{hand:['SVE/8','SVE/3'],deck:['SVI/194','SVE/8','SVE/3','SVE/8'],prizes:['SVE/5']},{active:mon('LOR/79')});
 assert.equal(ai(m).attack?.name,'Make It Rain');
});
test('Giratina conserves a small deck after reaching ten Lost Zone cards',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/79'),{lostZone:Array(10).fill('SVI/194'),deck:Array(5).fill('SVI/194')});
 assert.notEqual(ai(m).card,'LOR/79');
});
test('Ancient Wisdom charges a new Regi instead of an already powered attacker',()=>{
 const m=fixture('regigigas',mon('ASR/75',['SVE/6','SVE/6','SVE/8']),{bench:[mon('ASR/108')],discard:['SVE/8','SVE/8','SVE/6']});
 const p=m.state.players[0], d={player:0,prompt:'accelerate',context:{ancientWisdom:true}};
 const score=target=>historicalDecisionScore(m.state,d,{kind:'target',target});
 assert.ok(score(p.bench[0])>score(p.active));
});
test('Tachyon Bits sets up a Burning Rondo knockout',()=>{
 const m=fixture('iron-valiant-entei',mon('PAR/89'),{bench:[mon('BRS/22',['SVE/2','SVE/2'])]},{active:mon('LOR/130',[],{damage:140}),bench:[mon('ASR/46',[],{damage:70})]});
 const q=m.state.players[1], d={player:0,prompt:'tachyon'};
 const score=target=>historicalDecisionScore(m.state,d,{kind:'target',target});
 assert.ok(score(q.active)>score(q.bench[0]));
});
test('Banette can return a vulnerable active Pokémon when an attacker is ready',()=>{
 const m=fixture('banette',mon('SVI/88',['SVE/5'],{damage:200}),{bench:[mon('SVI/88',['SVE/5'])],hand:['PAR/171']});
 assert.equal(ai(m).card,'PAR/171');
 play(m,a=>a.kind==='play'&&a.card==='PAR/171');
 assert.equal(ai(m).target,m.state.players[0].active);
});
test('Double Gunner preserves the last Water Energy when it enables G-Max Spiral',()=>{
 const m=fixture('rapid-strike-urshifu-inteleon',mon('FST/79',['SVE/3']),{hand:['SVE/3']},{bench:[mon('LOR/79')]});
 assert.equal(ai(m).kind,'attach');
});
test('Toolbox considers a secondary attack that can take a knockout',()=>{
 const m=fixture('zoroark-toolbox',mon('ASR/85',['BRS/151']),{hand:['PAL/192'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/130',[],{damage:100}),prizes:['SVE/5']});
 const p=m.state.players[0],d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'attach',card:'PAL/192',target:p.active})>0);
});

test('Valiant does not use Jet Energy to abandon Entei without an exit',()=>{
 const m=fixture('iron-valiant-entei',mon('BRS/22',['SVE/2','SVE/2']),{bench:[mon('PAR/89'),mon('BRS/22')],hand:['PAL/190'],deck:Array(10).fill('SVI/189')},{bench:[mon('LOR/130'),mon('LOR/79')]});
 if(ai(m).kind==='ability')play(m,a=>a.kind==='ability'&&a.card==='BRS/22');
 const jet=m.decision.options.find(a=>a.kind==='attach'&&a.target===m.state.players[0].bench[0]);
 const attack=m.decision.options.find(a=>a.kind==='attack');
 assert.ok(historicalDecisionScore(m.state,m.decision,attack)>historicalDecisionScore(m.state,m.decision,jet));
});
test('Valiant uses Devolution to take the last prize from a damaged evolved Pokémon',()=>{
 const m=fixture('iron-valiant-entei',mon('BRS/22',['SVE/2']),{hand:['PAR/177'],prizes:['SVE/5']},{active:{stack:['SVI/87','SVI/88'],energy:[],damage:90},bench:[mon('LOR/79')]});
 assert.equal(ai(m).card,'PAR/177');assert.equal(ai(m).kind,'tool');
 play(m,a=>a.kind==='tool'&&a.card==='PAR/177');
 assert.equal(ai(m).card,'PAR/177');assert.equal(ai(m).kind,'attack');
 play(m,a=>a.kind==='attack'&&a.card==='PAR/177');
 while(m.decision&&!m.state.result&&m.decision.prompt==='prize')m.dispatch(0);
 assert.equal(m.state.result?.winner,0);
});
test('Toolbox can transform to a modest but useful attack rather than pass',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103'),{discard:['EVS/120'],hand:['PAL/190']},{active:mon('BRS/22')});
 assert.equal(ai(m).kind,'ability');assert.equal(ai(m).card,'EVS/103');
 play(m,a=>a.kind==='ability'&&a.card==='EVS/103');
 while(m.decision?.prompt!=='action')m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).kind,'attach');
});
test('Toolbox leaves single-copy Phantom Transformation attackers in discard when recycling',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103'),{discard:['EVS/120','EVS/102','EVS/103']});
 const d={player:0,prompt:'recycle',source:'PAL/188'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 const pass=historicalDecisionScore(m.state,d,{kind:'pass'});
 assert.ok(score('EVS/102')>pass);assert.ok(pass>score('EVS/120'));
});
test('Regigigas restores missing species and leaves basic Energy available for Ancient Wisdom',()=>{
 const m=fixture('regigigas',mon('ASR/75'),{discard:['ASR/108','SVE/8','SVE/6']});
 const d={player:0,prompt:'recycle',source:'PAL/188'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 const pass=historicalDecisionScore(m.state,d,{kind:'pass'});
 assert.ok(score('ASR/108')>pass);assert.ok(pass>score('SVE/8'));
});
test('Pidgeot Control prioritizes the Energy that disables an opponent attack',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{}, {active:mon('BRS/123',['BRS/151','PAL/190','SVE/2'])});
 const q=m.state.players[1], d={player:0,prompt:'discardAttached',source:'PAL/182'};
 const score=(card,index)=>historicalDecisionScore(m.state,d,{kind:'card',card,index,target:q.active});
 assert.ok(score('BRS/151',0)>score('PAL/190',1));
});
test('Pidgeot Control wins rather than spends a turn searching when Chi-Yu can mill the last cards',()=>{
 const m=fixture('pidgeot-control',mon('PAL/40',['SVE/2']),{bench:[mon('OBF/164')]},{deck:['SVE/5','SVE/5']});
 assert.equal(ai(m).kind,'attack');assert.equal(ai(m).card,'PAL/40');
 play(m,a=>a.kind==='attack'&&a.card==='PAL/40');
 assert.equal(m.state.result?.winner,0);assert.equal(m.state.result?.reason,'deck');
});

test('Regigigas refuses Research when it would remove the final mandatory draw',()=>{
 const m=fixture('regigigas',mon('ASR/75',['SVE/6','SVE/6','SVE/8']),{hand:['SVI/189'],deck:Array(8).fill('SVE/6')});
 const a=m.decision.options.find(a=>a.card==='SVI/189'&&a.kind==='play');
 assert.ok(a);assert.ok(historicalDecisionScore(m.state,m.decision,a)<0);
});
test('Regigigas uses Iono to rebuild a small deck if a mandatory draw remains',()=>{
 const m=fixture('regigigas',mon('ASR/75'),{hand:['PAL/185','SVE/6','SVE/8','SVI/194'],deck:Array(3).fill('SVE/6'),prizes:['SVE/5','SVE/5']});
 const a=m.decision.options.find(a=>a.card==='PAL/185'&&a.kind==='play');
 assert.ok(a);assert.ok(historicalDecisionScore(m.state,m.decision,a)>0);
});
test('Tachyon Bits plans two entries to set up an Entei knockout',()=>{
 const m=fixture('iron-valiant-entei',mon('PAR/89'),{bench:[mon('PAR/89'),mon('BRS/22',['SVE/2','SVE/2'])],hand:['SVI/194','SVI/194'],deck:Array(10).fill('SVI/189')},{active:mon('LOR/130',[],{damage:100}),bench:[mon('LOR/79',[],{damage:30})]});
 const q=m.state.players[1],d={player:0,prompt:'tachyon'};
 const score=target=>historicalDecisionScore(m.state,d,{kind:'target',target});
 assert.ok(score(q.active)>score(q.bench[0]));
});
test('Toolbox gusts the opponent whose weakness enables an immediate transformed knockout',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103'),{discard:['ASR/85'],hand:['PAL/192','PAR/160'],prizes:Array(4).fill('SVE/5')},{active:mon('LOR/130'),bench:[mon('SVI/81'),mon('ASR/46')],prizes:Array(3).fill('SVE/5')});
 const q=m.state.players[1],d={player:0,prompt:'gust'};
 const score=target=>historicalDecisionScore(m.state,d,{kind:'target',target});
 assert.ok(score(q.bench[0])>score(q.bench[1]));
 assert.equal(ai(m).card,'PAR/160');
 play(m,a=>a.kind==='play'&&a.card==='PAR/160');assert.equal(ai(m).target,q.bench[0]);
});
test('Control prioritizes discarding Cross Switcher over generic search items',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'));
 const d={player:0,prompt:'millItems'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 assert.ok(score('FST/230')>score('SVI/196'));
});
test('Gholdengo removes Safeguard with Cologne when Make It Rain would win',()=>{
 const m=fixture('gholdengo',mon('PAR/139',['SVE/8']),{hand:['ASR/136','SVE/3','SVE/8'],prizes:['SVE/5']},{active:mon('PAL/97')});
 const a=m.decision.options.find(a=>a.kind==='play'&&a.card==='ASR/136');
 assert.ok(a);assert.ok(historicalDecisionScore(m.state,m.decision,a)>0);
 play(m,a=>a.kind==='play'&&a.card==='ASR/136');
 assert.equal(ai(m).attack?.name,'Make It Rain');
});

test('Regigigas never activates PokéStop with three or fewer cards just because a species is missing',()=>{
 const m=fixture('regigigas',mon('ASR/75'),{deck:Array(4).fill('SVE/6')});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'useStadium',card:'PGO/68'})<0);
});
test('Regigigas keeps Super Rod in hand as a late-game source of additional draws',()=>{
 const m=fixture('regigigas',mon('ASR/75'),{hand:['PAL/188','SVI/189'],deck:Array(8).fill('SVE/6')});
 const d={player:0,prompt:'discard'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'card',card:'PAL/188'})<historicalDecisionScore(m.state,d,{kind:'card',card:'SVI/189'}));
});

test('Mew copies the actual strongest attack instead of overvaluing a single Fusion Strike Energy',()=>{
 const m=fixture('mew-fusion-strike',mon('FST/114',['BRS/151']),{bench:[mon('FST/185'),mon('FST/124',['FST/244'])]},{active:mon('LOR/130')});
 const d={player:0,prompt:'copyAttack'};
 const score=(name,damage)=>historicalDecisionScore(m.state,d,{kind:'attackChoice',attack:{name,damage}});
 assert.ok(score('Techno Blast',210)>score('Melodious Echo',0));
 // Three Fusion Strike Energy yield 210, four yield 280; the copied attack must reflect this.
 m.state.players[0].bench[1].energy.push('FST/244','FST/244','FST/244');
 assert.ok(score('Melodious Echo',0)>score('Techno Blast',210));
});
test('Mew avoids drawing the entire deck with Fusion Strike System',()=>{
 const m=fixture('mew-dte',mon('FST/114',['BRS/151']),{bench:[mon('FST/185'),mon('FST/185'),mon('FST/113'),mon('FST/113')],deck:Array(4).fill('SVI/194')});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'ability',card:'FST/185'})<0);
});
test('Banette, Rapid Strike and Toolbox preserve the mandatory draw instead of using Research',()=>{
 for(const [deck,unit] of [['banette','SVI/88'],['rapid-strike-urshifu-inteleon','FST/79'],['zoroark-toolbox','EVS/103']]){
  const m=fixture(deck,mon(unit),{hand:['SVI/189'],deck:Array(8).fill('SVI/194')});
  assert.ok(historicalDecisionScore(m.state,{player:0,prompt:'action'},{kind:'play',card:'SVI/189'})<0,deck);
 }
});
test('Rapid Strike retains a charged Rapid Strike Energy when a basic Energy can be returned instead',()=>{
 const m=fixture('rapid-strike-urshifu-inteleon',mon('FST/79',['BST/140','SVE/3']));
 const d={player:0,prompt:'returnAttached'};
 const score=(card,index)=>historicalDecisionScore(m.state,d,{kind:'card',card,index});
 assert.ok(score('SVE/3',1)>score('BST/140',0));
});
test('Toolbox preserves its last Energy if a transformation still needs an attachment',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103'),{hand:['BRS/151','SIT/68','PAL/185'],discard:['ASR/85'],bench:[mon('ASR/60')]});
 const d={player:0,prompt:'discard'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'card',card:'BRS/151'})<historicalDecisionScore(m.state,d,{kind:'card',card:'SIT/68'}));
});
test('Tachyon Bits puts counters on a devolution target to enable the last prize',()=>{
 const m=fixture('iron-valiant-entei',mon('PAR/89'),{bench:[mon('BRS/22',['SVE/2'])],hand:['PAR/177','SVI/194'],prizes:['SVE/5']},{active:mon('LOR/79',[],{damage:30}),bench:[{stack:['SVI/87','SVI/88'],energy:[],damage:40}]});
 const q=m.state.players[1],d={player:0,prompt:'tachyon'};
 const score=target=>historicalDecisionScore(m.state,d,{kind:'target',target});
 assert.ok(score(q.bench[0])>score(q.active));
});
test('Pidgeot Control recognizes Mew VMAX copying a powered attack despite zero printed damage',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55',['BRS/151','BRS/151']),{bench:[mon('PAL/40',['SVE/2'])]}, {active:mon('FST/114',['BRS/151']),bench:[mon('FST/185')],deck:['SVE/5','SVE/5']});
 const p=m.state.players[0],d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'retreat',target:p.bench[0],payment:[0,1]})>0);
});
test('Pidgeot Control uses Magma Basin to supply Chi-Yu with Fire Energy',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{bench:[mon('PAL/40')],discard:['SVE/2'],hand:['BRS/144']});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'stadium',card:'BRS/144'})>0);
});
test('Mew copies Max Miracle through Safeguard when Techno Blast deals zero damage',()=>{
 const m=fixture('mew-dte',mon('FST/114',['BRS/151']),{bench:[mon('FST/185'),mon('FST/114')]},{active:mon('PAL/97')});
 const d={player:0,prompt:'copyAttack'};
 const score=(name,damage)=>historicalDecisionScore(m.state,d,{kind:'attackChoice',attack:{name,damage}});
 assert.ok(score('Max Miracle',130)>score('Techno Blast',210));
});

test('Banette plays Trekking Shoes to find missing energy while retaining a mandatory draw',()=>{
 const m=fixture('banette',mon('SVI/88'),{hand:['ASR/156','SVI/86'],deck:Array(10).fill('SVI/194')});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'ASR/156'})>0);
 m.state.players[0].deck.splice(2);
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'ASR/156'})<0);
});
test('Banette Fog Crystal takes Psychic Energy over a redundant basic when item lock is not charged',()=>{
 const m=fixture('banette',mon('SVI/88'),{hand:['CRE/140'],bench:[mon('SVI/87')]});
 const d={player:0,prompt:'searchHand',source:'CRE/140'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 assert.ok(score('SVE/5')>score('SVI/87'));
});
test('Banette does not discard the sole Psychic Energy needed for Everlasting Darkness',()=>{
 const m=fixture('banette',mon('SVI/88'),{hand:['SVE/5','PAR/171'],discard:['SVE/5']});
 const d={player:0,prompt:'discard'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 assert.ok(score('SVE/5')<score('PAR/171'));
});
test('Toolbox refreshes a stalled hand without Energy even when it holds several evolution cards',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103'),{hand:['PAL/185','SIT/68','EVS/103','ASR/62','PGO/20','FST/225','PAL/188']});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'PAL/185'})>0);
});
test('Toolbox saves Reversal Energy when not behind and its attachment cannot enable an attack',()=>{
 const m=fixture('zoroark-toolbox',mon('ASR/60'),{hand:['PAL/192']});
 const p=m.state.players[0],d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'attach',card:'PAL/192',target:p.active})<0);
});
test('Toolbox avoids Arezu when its small deck and hand already contain the necessary evolution',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/102'),{hand:['LOR/153','EVS/103'],deck:Array(3).fill('SIT/68')});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'LOR/153'})<0);
});
test('Control benches Spiritomb when it can disable the opposing Genesect V draw engine',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{hand:['PAL/89']},{active:mon('FST/114',['BRS/151']),bench:[mon('FST/185')]});
 const action=m.decision.options.find(a=>a.kind==='bench'&&a.card==='PAL/89');
 assert.ok(action);
 assert.ok(historicalDecisionScore(m.state,m.decision,action)>0);
});
test('Control preserves a live Snorlax trap instead of recycling an unnecessary Arven',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{bench:[mon('OBF/164')],discard:['LOR/164','OBF/186']},{active:mon('FST/185')});
 const d={player:0,prompt:'recycle',source:'SVI/182'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 assert.ok(score('LOR/164')>score('OBF/186'));
});
test('Control does not use Penny on a damaged active when the only replacement cannot defend or attack',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55',[],{damage:90}),{bench:[mon('MEW/16')],hand:['SVI/183']},{active:mon('FST/185',['SVE/8','SVE/8','BRS/151'])});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'SVI/183'})<0);
});
test('Iron Valiant gusts a two-prize target when Entei can take the final two prizes',()=>{
 const m=fixture('iron-valiant-entei',mon('BRS/22',['SVE/2','SVE/2']),{hand:['PAL/172'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/79'),bench:[mon('LOR/130',[],{damage:180}),mon('FST/185')]});
 const d={player:0,prompt:'action'},q=m.state.players[1];
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'PAL/172'})>0);
 const score=target=>historicalDecisionScore(m.state,{player:0,prompt:'gust'},{kind:'target',target});
 assert.ok(score(q.bench[0])>score(q.bench[1]));
});
test('Regieleki aims Teraspark at an unprotected knockout rather than a high-value healthy target',()=>{
 const m=fixture('regigigas',mon('EVS/60',['SVE/4','SVE/4','SVE/8']),{}, {bench:[mon('FST/114',[],{damage:0}),mon('LOR/79',[],{damage:40}),mon('BRS/41')]});
 const q=m.state.players[1],d={player:0,prompt:'snipe'};
 const score=target=>historicalDecisionScore(m.state,d,{kind:'target',target});
 assert.ok(score(q.bench[0])===-1000&&score(q.bench[1])===-1000);
 q.bench[2]=null;
 assert.ok(score(q.bench[1])>score(q.bench[0]));
});
test('Regigigas prefers a basic Energy over a second special Energy when Luminous would lose its colour',()=>{
 const m=fixture('regigigas',mon('ASR/75',['PAL/191']),{discard:['LOR/171','SVE/6']});
 const d={player:0,prompt:'recoverEnergy',context:{ancientWisdom:true,target:m.state.players[0].active}};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'card',card});
 assert.ok(score('SVE/6')>score('LOR/171'));
});
test('Control searches for Pidgeot ex with Ultra Ball when Pidgey and Snorlax are already in play',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{bench:[mon('MEW/16')],hand:['SVI/196','PAL/185','SVI/183']});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'SVI/196'})>0);
});
test('Iron Valiant takes two final prizes via Tachyon Bits rather than a one-prize Entei knockout',()=>{
 const m=fixture('iron-valiant-entei',mon('BRS/22',['SVE/2','SVE/2']),{bench:[mon('PAR/89')],hand:['SVI/194'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/79'),bench:[mon('LOR/130',[],{damage:200})]});
 const d={player:0,prompt:'action'};
 const sw=historicalDecisionScore(m.state,d,{kind:'play',card:'SVI/194'});
 const atk=m.decision.options.find(a=>a.kind==='attack'&&a.card==='BRS/22');
 assert.ok(atk);assert.ok(sw>historicalDecisionScore(m.state,d,atk));
});
test('Banette and Toolbox conserve remaining draws with a powered attacker in the late game',()=>{
 for(const [deck,unit,es] of [['banette','SVI/88',['SVE/5']],['zoroark-toolbox','ASR/85',['BRS/151']]]){
  const m=fixture(deck,mon(unit,es),{bench:[mon('SIT/68')],hand:['SVE/5','SVI/194'],deck:Array(8).fill('SVI/194')},{active:mon('LOR/79'),bench:[mon('LOR/130'),mon('LOR/130'),mon('LOR/130')]});
  const d={player:0,prompt:'action'};
  assert.ok(historicalDecisionScore(m.state,d,{kind:'ability',card:'SIT/68'})<0,deck);
 }
});
test('Regigigas avoids Gift Energy deckout on an imminent knockout unless the attachment wins immediately',()=>{
 const m=fixture('regigigas',mon('ASR/75',['SVE/6','SVE/6']),{hand:['LOR/171'],deck:Array(4).fill('SVE/6'),discard:['LOR/171']},{active:mon('LOR/130')});
 const p=m.state.players[0],d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'attach',card:'LOR/171',target:p.active})<0);
 assert.ok(historicalDecisionScore(m.state,{player:0,prompt:'recoverEnergy',context:{ancientWisdom:true,target:p.active}},{kind:'card',card:'LOR/171'})<0);
});

test('Control preserves Quick Search draws when already trapping and winning the deck race',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{bench:[mon('OBF/164')],deck:Array(7).fill('SVI/194')},{active:mon('FST/185'),deck:Array(3).fill('SVE/5')});
 assert.ok(historicalDecisionScore(m.state,{player:0,prompt:'action'},{kind:'ability',card:'OBF/164'})<0);
});
test('Control keeps Cyllene and Pal Pad when its own deck is running out',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{deck:Array(4).fill('SVI/194'),discard:['ASR/138','LOR/164']},{active:mon('FST/185'),deck:Array(9).fill('SVE/5')});
 const d={player:0,prompt:'recycle',source:'SVI/182'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'card',card:'ASR/138'})>historicalDecisionScore(m.state,d,{kind:'card',card:'LOR/164'}));
});
test('Control plans the switch to Snorlax before gusting a passive target',()=>{
 const m=fixture('pidgeot-control',mon('MEW/16',['SVE/2']),{bench:[mon('PGO/55')],hand:['PAL/172']},{active:mon('LOR/130',['SVE/1','SVE/5','SVE/3']),bench:[mon('FST/185')]});
 const p=m.state.players[0];
 assert.ok(historicalDecisionScore(m.state,{player:0,prompt:'action'},{kind:'retreat',target:p.bench[0],payment:[0]})>0);
});
test('Regigigas preserves the only missing species in hand until Ancient Wisdom can activate',()=>{
 const m=fixture('regigigas',mon('ASR/130'),{hand:['ASR/37','PAL/188'],bench:[mon('ASR/75'),mon('ASR/108'),mon('EVS/60'),mon('ASR/118')]});
 const d={player:0,prompt:'discard'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'card',card:'ASR/37'})<historicalDecisionScore(m.state,d,{kind:'card',card:'PAL/188'}));
});
test('Regigigas does not retreat to an uncharged attacker on the promise of unavailable Ancient Wisdom',()=>{
 const m=fixture('regigigas',mon('ASR/37',['SVE/8','SVE/8','SVE/6']),{bench:[mon('ASR/118')],discard:['SVE/1','SVE/2','SVE/8']});
 const p=m.state.players[0];
 assert.ok(historicalDecisionScore(m.state,{player:0,prompt:'action'},{kind:'retreat',target:p.bench[0],payment:[0,1,2]})<0);
});
test('Regigigas uses Iono when it can rescue the final mandatory draw',()=>{
 const m=fixture('regigigas',mon('ASR/75'),{hand:['PAL/185','SVI/194','SVI/196','ASR/37'],deck:['SVE/6','SVE/6'],prizes:['SVE/5','SVE/5','SVE/5','SVE/5']});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'PAL/185'})>2000);
});
test('Toolbox cannot count Reversal Energy to charge a benched transformation that can only enter via Jet Energy',()=>{
 const m=fixture('zoroark-toolbox',mon('SIT/68'),{bench:[mon('EVS/103')],hand:['PAL/190','PAL/192'],discard:['ASR/85'],prizes:Array(5).fill('SVE/5')},{active:mon('SVI/81'),prizes:Array(3).fill('SVE/5')});
 const p=m.state.players[0],d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'ability',card:'EVS/103',target:p.bench[0]})<0);
});
test('Toolbox recycles an extra attacker to avoid deckout when no other recovery target remains',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103'),{discard:['ASR/85'],deck:Array(3).fill('SVI/194')});
 const d={player:0,prompt:'recycle',source:'PAL/188'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'card',card:'ASR/85'})>historicalDecisionScore(m.state,d,{kind:'pass'}));
});
test('Banette prioritizes a legal Iono rescue over consuming the last deck card or playing Turo',()=>{
 const m=fixture('banette',mon('SVI/88',['SVE/5'],{damage:130}),{bench:[mon('SVI/88',['SVE/5'])],hand:['PAL/185','PAR/171','SVI/87','SIT/68','SVI/86','FST/225'],deck:['SVI/194'],prizes:['SVE/5','SVE/5']});
 const d={player:0,prompt:'action'};
 const score=card=>historicalDecisionScore(m.state,d,{kind:'play',card});
 assert.ok(score('PAL/185')>score('PAR/171'));
 assert.ok(score('CRE/140')<0);
});
test('Banette gusts a damaged two-prize Pokémon when Everlasting Darkness wins immediately',()=>{
 const m=fixture('banette',mon('SVI/88',['SVE/5']),{hand:['PAL/172'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/130'),bench:[mon('FST/185',[],{damage:170})]});
 const d={player:0,prompt:'action'};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'play',card:'PAL/172'})>0);
});
test('Regigigas uses Boss to take the final two prizes when the active target is not a knockout',()=>{
 const m=fixture('regigigas',mon('ASR/75',['SVE/6','SVE/6','SVE/8']),{hand:['PAL/172'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/131'),bench:[mon('FST/185',[],{damage:90})]});
 assert.ok(historicalDecisionScore(m.state,{player:0,prompt:'action'},{kind:'play',card:'PAL/172'})>0);
});
