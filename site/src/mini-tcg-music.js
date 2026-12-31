// Original, musically aligned loops for ErgosPokemonParty.
// AudioBufferSourceNode loops by sample, without media-element seek latency.
export const miniMusicKey='ergo-tcg-music-v1';
export const miniMusicPath='/public/audio/pixel-duel.mp3';
export const miniLobbyMusicPath='/public/audio/pixel-lounge.mp3';
export const miniMusicChange='ergo-mini-music-change';
const tracks={
  battle:{path:miniMusicPath,volume:.48},
  lobby:{path:miniLobbyMusicPath,volume:.34}
};
let enabled=true,active=false,lobby=false,context,current,homeObserver;
const buffers=new Map(),positions=new Map(),fallbackPlayers=new Map(),failed=new Set();
export function miniMusicEnabled(){
  try{const saved=globalThis.localStorage?.getItem(miniMusicKey);if(saved!==null&&saved!==undefined)enabled=saved!=='off';}catch{}
  return enabled;
}
export function setMiniMusicEnabled(value){
  enabled=Boolean(value);
  try{globalThis.localStorage?.setItem(miniMusicKey,enabled?'on':'off');}catch{}
  syncMiniMusic();
  globalThis.window?.dispatchEvent(new Event(miniMusicChange));
}
export function setMiniMusicActive(value){active=Boolean(value);syncMiniMusic();}
export function setMiniMusicLobby(value){
  lobby=Boolean(value);
  const home=globalThis.document?.getElementById?.('home');
  if(home&&!homeObserver&&globalThis.MutationObserver){
    homeObserver=new MutationObserver(syncMiniMusic);
    homeObserver.observe(home,{attributes:true,attributeFilter:['hidden']});
  }
  syncMiniMusic();
}
function wanted(){
  if(!miniMusicEnabled()||globalThis.document?.hidden)return null;
  return active?'battle':lobby&&!globalThis.document?.getElementById?.('home')?.hidden?'lobby':null;
}
// Both audio files use a phrase-matched equal-power-style raised-cosine overlap.
// A 5 ms correction to decoded boundary samples removes any residual codec edge.
export function smoothMiniLoop(buffer){
  const n=Math.min(Math.round(buffer.sampleRate*.005),Math.floor(buffer.length/4));
  if(n<2)return buffer;
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    const samples=buffer.getChannelData(channel),tail=samples.length-1;
    const mean=(samples[0]+samples[tail])/2,headDiff=mean-samples[0],tailDiff=mean-samples[tail];
    for(let i=0;i<n;i++){
      const w=(1+Math.cos(Math.PI*i/(n-1)))/2;
      samples[i]+=headDiff*w;samples[tail-i]+=tailDiff*w;
    }
  }
  return buffer;
}
function stopWeb(fade=false){
  if(!current)return;
  const {mode,source,gain,start,offset,duration}=current;current=null;
  const now=context.currentTime;
  positions.set(mode,(offset+Math.max(0,now-start))%duration);
  const until=now+(fade ? .2 : 0);
  try{
    if(fade){gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now);gain.gain.linearRampToValueAtTime(0,until);}
    source.stop(until);
  }catch{}
}
function stopFallback(keep){
  for(const [mode,player] of fallbackPlayers)if(mode!==keep){
    if(!player.paused)player.pause();
    if(!active&&mode==='battle'){try{player.currentTime=0;}catch{}}
  }
}
function fallback(mode){
  if(!mode||!globalThis.Audio)return;
  try{
    let player=fallbackPlayers.get(mode);
    if(!player){player=new Audio(tracks[mode].path);player.loop=true;player.preload='auto';player.volume=tracks[mode].volume;fallbackPlayers.set(mode,player);}
    if(player.paused)player.play()?.catch(()=>{});
  }catch{}
}
function loadTrack(mode){
  if(!buffers.has(mode)){
    const job=fetch(tracks[mode].path).then(response=>{
      if(!response.ok)throw Error('Audio konnte nicht geladen werden');
      return response.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).then(smoothMiniLoop).catch(()=>{
      buffers.delete(mode);failed.add(mode);return null;
    });
    buffers.set(mode,job);
  }
  return buffers.get(mode);
}
function begin(mode,buffer){
  if(!buffer||wanted()!==mode||context.state!=='running'||current?.mode===mode)return;
  if(current)stopWeb(true);
  stopFallback(null);
  const source=context.createBufferSource(),gain=context.createGain();
  source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=buffer.duration;
  source.connect(gain);gain.connect(context.destination);
  const now=context.currentTime,offset=(positions.get(mode)||0)%buffer.duration;
  gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(tracks[mode].volume,now+.2);
  source.start(now,offset);
  current={mode,source,gain,start:now,offset,duration:buffer.duration};
  source.onended=()=>{source.disconnect();gain.disconnect();};
}
export function syncMiniMusic(){
  const mode=wanted();
  if(!mode){stopWeb();stopFallback(null);if(!active)positions.delete('battle');return;}
  if(current&&current.mode!==mode)stopWeb(true);
  if(!active)positions.delete('battle');
  stopFallback(mode);
  const AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!AudioContext||failed.has(mode)){fallback(mode);return;}
  try{
    if(!context)context=new AudioContext();
    if(current?.mode===mode&&context.state==='running')return;
    // Resume must occur synchronously from a pointer/key event on restrictive browsers.
    const ready=context.state==='running'?Promise.resolve():context.resume();
    Promise.resolve(ready).catch(()=>{}).then(()=>loadTrack(mode)).then(buffer=>{
      if(wanted()!==mode)return;
      if(!buffer){fallback(mode);return;}
      begin(mode,buffer);
      // Prepare the other scene while this one is playing, so switching need not wait for a download.
      loadTrack(mode==='battle'?'lobby':'battle');
    }).catch(()=>{if(wanted()===mode)fallback(mode);});
  }catch{fallback(mode);}
}
for(const type of ['pointerdown','touchend','keydown','click'])globalThis.window?.addEventListener(type,syncMiniMusic,{capture:true,passive:true});
globalThis.window?.addEventListener('storage',event=>{if(event.key===miniMusicKey||event.key===null){syncMiniMusic();globalThis.window.dispatchEvent(new Event(miniMusicChange));}});
globalThis.document?.addEventListener('visibilitychange',syncMiniMusic);
globalThis.window?.addEventListener('pagehide',()=>{stopWeb();stopFallback(null);});
globalThis.window?.addEventListener('pageshow',syncMiniMusic);
