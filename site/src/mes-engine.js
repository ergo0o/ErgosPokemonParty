(function(g){
if(g.MESEngine)return;
const cards={};
function mon(name,type,hp,from,attacks){cards[name]={name,type,hp,from,attacks,kind:'pokemon',image:'cards/MES '+name+'.webp'}}
const a=(name,cost,damage,effect='',value=0)=>({name,cost,damage,effect,value});
mon('Bisasam','grass',70,null,[a('Tackle',1,10),a('Rankenhieb',2,30)]);mon('Bisaknosp','grass',100,'Bisasam',[a('Rankenhieb',1,30),a('Rasierblatt',3,60)]);mon('Myrapla','grass',50,null,[a('Absorber',1,10,'heal',10)]);mon('Duflor','grass',90,'Myrapla',[a('Megasauger',2,60,'heal',20)]);mon('Owei','grass',60,null,[a('Walzer',2,40)]);mon('Kokowei','grass',120,'Owei',[a('Samenbomben',2,40),a('Stakkato-Einschlag',3,80)]);mon('Sichlor','grass',80,null,[a('Kreuzschere',2,20,'coinBonus',40)]);
mon('Pikachu','lightning',70,null,[a('Ruckzuckhieb',1,10),a('Elektroball',2,30)]);mon('Raichu','lightning',100,'Pikachu',[a('Elektroball',1,30),a('Donner',3,60)]);mon('Magnetilo','lightning',60,null,[a('Donnerschock',1,20)]);mon('Magneton','lightning',110,'Magnetilo',[a('Donnerschock',1,20),a('Magnetischer Kreis',2,20,'bench',20)]);mon('Voltobal','lightning',50,null,[a('Walzer',1,10),a('Funkensprung',2,30)]);mon('Lektrobal','lightning',80,'Voltobal',[a('Tempoangriff',1,40),a('Einzelschussballern',3,120,'coinFail')]);mon('Elektek','lightning',90,null,[a('Fusskick',1,20),a('Elektrohieb',2,50)]);
mon('Glumanda','fire',70,null,[a('Kratzer',1,10),a('Glut',2,30)]);mon('Glutexo','fire',70,'Glumanda',[a('Glut',1,30),a('Flammenwurf',3,60)]);mon('Fukano','fire',80,null,[a('Nagen',2,30),a('Bodycheck',3,50)]);mon('Arkani','fire',140,'Fukano',[a('Flammenblitz',3,90,'coinBonus',30)]);mon('Vulpix','fire',60,null,[a('Irrlicht',1,20)]);mon('Vulnona','fire',100,'Vulpix',[a('Flammenschweif',2,70)]);mon('Magmar','fire',90,null,[a('Flackern',1,20),a('Magmahieb',2,50)]);
mon('Schiggy','water',70,null,[a('Tackle',1,10),a('Aquaknarre',2,30)]);mon('Schillok','water',100,'Schiggy',[a('Aquaknarre',1,30),a('Schädelwumme',3,60)]);mon('Quapsel','water',60,null,[a('Klaps',1,20)]);mon('Quaputzi','water',90,'Quapsel',[a('Wellenplatscher',1,50)]);mon('Karpador','water',30,null,[a('Platscher',1,10)]);mon('Garados','water',160,'Karpador',[a('Schwanzschmetterer',3,90,'coinFail'),a('Hyperstrahl',4,120)]);mon('Lapras','water',110,null,[a('Surfer',2,50)]);
for(const name of ['Trank','Tausch'])cards[name]={name,kind:'item',image:'cards/MES '+name+'.webp'};
const decks={grass:['Bisasam','Bisaknosp','Myrapla','Duflor','Owei','Kokowei','Sichlor'],lightning:['Pikachu','Raichu','Magnetilo','Magneton','Voltobal','Lektrobal','Elektek'],fire:['Glumanda','Glutexo','Fukano','Arkani','Vulpix','Vulnona','Magmar'],water:['Schiggy','Schillok','Quapsel','Quaputzi','Karpador','Garados','Lapras']};
const energyNames = { grass: 'Pflanze', fire: 'Feuer', water: 'Wasser', lightning: 'Elektro' };
const energyIds = { grass: 'HS115', fire: 'HS116', water: 'HS117', lightning: 'HS118' };

function energyCard(type, starter = false) {
  const name = energyNames[type];
  const file = starter ? 'MES ' + name + ' Starter' : energyIds[type];
  return { kind: 'energy', type, name, image: 'cards/' + file + '.webp' };
}

function deckContents(type) {
  const [base, stageOne, otherBase, otherStage, lastBase, lastStage, single] = decks[type];
  const deck = [base, stageOne, stageOne, otherBase, otherBase, otherStage,
    lastBase, lastBase, lastStage, single, 'Trank', 'Tausch'].map(name => cards[name]);
  deck.push(energyCard(type), energyCard(type), energyCard(type));
  const active = { ...cards[base], image: 'cards/MES ' + base + ' Starter.webp' };
  return { deck, active, energy: energyCard(type, true) };
}

function create(types,starter=0,rng=Math.random,existing=null){let uid=0;const inst=c=>({...c,id:++uid});const shuffle=l=>{for(let i=l.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l};const stack=c=>({cards:[c],damage:0});const players=existing?existing.players:types.map(t=>{
  const { deck, active, energy } = deckContents(t);
  const list = shuffle(deck.map(inst));
  return { type:t, deck:list, hand:list.splice(0,3), active:stack(inst(active)), bench:[null,null,null], energy:[inst(energy)], discard:[], points:0, placed:false };
});let s=existing||{players,turn:starter,winner:null,pending:null,metrics:players.map(()=>({damage:0,knockouts:0,evolutions:0,healed:0,attacks:0}))};const top=m=>m?.cards.at(-1);const target=(p,i)=>i===-1?p.active:p.bench[i];const draw=()=>{let p=players[s.turn];p.placed=false;if(p.deck.length)p.hand.push(p.deck.shift())};if(!existing)draw();
function legal(){if(s.winner!==null)return [];let p=players[s.turn];if(s.pending)return p.bench.flatMap((m,i)=>m?[{kind:'promote',i}]:[]);let out=[{kind:'end'}];for(const c of p.hand){if(c.kind==='energy'&&!p.placed)out.push({kind:'play',id:c.id,i:-2});if(c.kind==='pokemon'){for(let i=-1;i<3;i++){let m=target(p,i);if((!m&&i>=0&&!c.from)||(m&&c.from===top(m).name))out.push({kind:'play',id:c.id,i})}}if(c.name==='Trank'){for(let i=-1;i<3;i++)if(target(p,i)?.damage>0)out.push({kind:'play',id:c.id,i})}if(c.name==='Tausch')p.bench.forEach((m,i)=>{if(m)out.push({kind:'play',id:c.id,i})})}top(p.active)?.attacks.forEach((a,i)=>{if(p.energy.length>=a.cost)out.push({kind:'attack',i})});return out}
function end(){s.turn=1-s.turn;draw()}
function act(x,coin){if(!legal().some(y=>y.kind===x.kind&&y.i===x.i&&y.id===x.id))return false;let p=players[s.turn],q=players[1-s.turn],metrics=s.metrics[s.turn];if(x.kind==='end'){end();return true}if(x.kind==='promote'){p.active=p.bench[x.i];p.bench[x.i]=null;s.pending=null;draw();return true}if(x.kind==='play'){let c=p.hand.splice(p.hand.findIndex(c=>c.id===x.id),1)[0],m=target(p,x.i);if(c.kind==='energy'){p.energy.push(c);p.placed=true}else if(c.kind==='pokemon'){if(m){m.cards.push(c);metrics.evolutions++;}else p.bench[x.i]=stack(c)}else{if(c.name==='Trank'){metrics.healed+=Math.min(30,m.damage);m.damage=Math.max(0,m.damage-30);}else{[p.active,p.bench[x.i]]=[p.bench[x.i],p.active]}p.discard.push(c)}return true}let a=top(p.active).attacks[x.i],d=a.damage;let heads=coin??rng()<.5;if(a.effect==='coinBonus'&&heads)d+=a.value;if(a.effect==='coinFail'&&!heads)d=0;if(a.effect==='bench')d+=p.bench.filter(m=>top(m)?.type==='lightning').length*a.value;if(a.effect==='heal'){metrics.healed+=Math.min(p.active.damage,a.value);p.active.damage=Math.max(0,p.active.damage-a.value);}metrics.attacks++;metrics.damage+=d;q.active.damage+=d;s.last={name:a.name,damage:d};if(q.active.damage>=top(q.active).hp){q.discard.push(...q.active.cards);q.active=null;p.points++;metrics.knockouts++;if(p.points>=3||!q.bench.some(Boolean)){s.winner=s.turn;return true}let choices=q.bench.flatMap((m,i)=>m?[i]:[]);if(choices.length===1){q.active=q.bench[choices[0]];q.bench[choices[0]]=null}else{s.turn=1-s.turn;s.pending='promote';return true}}end();return true}
return {state:s,legal,act,top,target};}
const deckNames = Object.fromEntries(Object.entries(decks).map(([type, [starter]]) => [type, starter]));
g.MESEngine={create,cards,decks,deckNames,deckContents};})(typeof window!=='undefined'?window:globalThis);
