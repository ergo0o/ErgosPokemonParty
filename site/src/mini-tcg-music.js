// An original instrumental background loop made for this project.
export const miniMusicKey='ergo-tcg-music-v1';
export const miniMusicPath='/public/audio/pixel-duel.mp3';
let enabled=true,active=false,player;
export function miniMusicEnabled(){
  try{const saved=globalThis.localStorage?.getItem(miniMusicKey);if(saved!==null&&saved!==undefined)enabled=saved!=='off';}catch{}
  return enabled;
}
export function setMiniMusicEnabled(value){
  enabled=Boolean(value);
  try{globalThis.localStorage?.setItem(miniMusicKey,enabled?'on':'off');}catch{}
  syncMiniMusic();
}
export function setMiniMusicActive(value){
  const next=Boolean(value);
  if(active===next)return;
  active=next;
  syncMiniMusic();
}
export function syncMiniMusic(){
  if(!active||!miniMusicEnabled()||globalThis.document?.hidden){
    if(player){player.pause();if(!active){try{player.currentTime=0;}catch{}}}
    return;
  }
  try{
    if(!player){
      if(!globalThis.Audio)return;
      player=new Audio(miniMusicPath);
      player.loop=true;
      player.preload='auto';
      player.volume=.5;
    }
    if(player.paused)player.play()?.catch(()=>{}); // autoplay restrictions: retry on real input
  }catch{}
}
for(const type of ['pointerdown','touchend','keydown','click'])globalThis.window?.addEventListener(type,syncMiniMusic,{capture:true,passive:true});
globalThis.window?.addEventListener('storage',event=>{if(event.key===miniMusicKey||event.key===null)syncMiniMusic();});
globalThis.document?.addEventListener('visibilitychange',syncMiniMusic);
globalThis.window?.addEventListener('pagehide',()=>player?.pause());
globalThis.window?.addEventListener('pageshow',syncMiniMusic);
