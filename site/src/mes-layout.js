/* Shared live MES board arrangement: own side always at bottom. */
window.layoutMES=function(root){
 const field=root.querySelector('.mesField'),left=root.querySelector('.mesTable>aside:first-child'),right=root.querySelector('.mesTable>aside:last-child');
 if(!field||!left||!right)return;
 const players=[...left.querySelectorAll('.mesPlayer')],zones=[...right.querySelectorAll('[data-i="-2"]')];
 if(players.length!==2||zones.length!==2)return;
 field.classList.add('mesRearranged');left.classList.add('mesPlayerColumn');
 players.forEach((player,i)=>{
  const pile=player.querySelector('.mesPiles'),deck=pile?.querySelector('.mesPile:not(button)'),discard=pile?.querySelector('button');
  if(!deck||!discard)return;
  deck.classList.add('mesBoardPile','mesBoardDeck',i?'mesOwnPile':'mesEnemyPile');discard.classList.add('mesBoardPile','mesBoardDiscard',i?'mesOwnPile':'mesEnemyPile');
  for(const [el,label] of [[deck,i?'Mein Deck':'Deck vom Gegner'],[discard,i?'Mein Ablagestapel':'Ablagestapel vom Gegner']]){const small=el.querySelector('small');if(small)small.textContent=label;el.setAttribute('aria-label',label);}field.append(deck,discard);pile.remove();
  const points=player.querySelector('.mesPoints'),num=points?.querySelectorAll('.won').length??0;
  if(points){const score=document.createElement('strong');score.className='mesBigScore';score.textContent=num+' / 3 Punkte';points.before(score);}
  const zone=zones.find(z=>Number(z.dataset.owner)===(i?0:1));if(zone){zone.classList.add('mesEnergyZone');player.append(zone);}
 });
};
window.TCGPauseOverlay=(()=>{
 let dialog=null;function show(paused){if(!paused){if(dialog){dialog.close();dialog.remove();dialog=null;}return;}if(dialog)return;dialog=document.createElement('dialog');dialog.className='globalGamePause';dialog.innerHTML='<div class="pauseSymbol">Ⅱ</div><h2>Spielpause</h2><p>Ergo hat alle Multiplayer-Spiele pausiert.</p><p>Die Spielzeit steht still. Warte, bis es weitergeht.</p>';dialog.addEventListener('cancel',e=>e.preventDefault());document.body.append(dialog);dialog.showModal();}return {show};
})();