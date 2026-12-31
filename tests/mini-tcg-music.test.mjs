import test from 'node:test';
import assert from 'node:assert/strict';
import {miniButtonCue} from '../site/src/mini-tcg-sound.js';
import {miniMusicKey,miniMusicPath,miniLobbyMusicPath,miniMusicEnabled,setMiniMusicEnabled,setMiniMusicActive,setMiniMusicLobby,syncMiniMusic,smoothMiniLoop} from '../site/src/mini-tcg-music.js';
import {readFile} from 'node:fs/promises';

test('button feedback is concise and ignores disabled and sound-toggle controls',()=>{
 const button=(label,kind=null,disabled=false)=>({textContent:label,disabled,getAttribute:()=>null,closest:()=>null,matches:s=>Boolean(kind&&s.split(',').includes(kind))});
 assert.equal(miniButtonCue(button('Ich beginne','[data-first]')),'confirm');
 assert.equal(miniButtonCue(button('Zug beenden')),'confirm');
 assert.equal(miniButtonCue(button('Coach aktivieren')),'click');
 assert.equal(miniButtonCue(button('Zug beenden',null,true)),null);
 assert.equal(miniButtonCue(button('Ton: An','[data-sound-toggle]')),null);
});
test('music preference is independent, loops, pauses on hide/leave and resumes only when active',()=>{
 const store=new Map(),instances=[];
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 globalThis.document={hidden:false};
 globalThis.Audio=class{
  constructor(src){this.src=src;this.paused=true;this.currentTime=0;instances.push(this);}
  play(){this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
 };
 try{
  assert.ok(miniMusicEnabled());setMiniMusicActive(true);assert.equal(instances.length,1);
  const a=instances[0];assert.equal(a.src,miniMusicPath);assert.ok(a.loop);assert.equal(a.paused,false);
  setMiniMusicEnabled(false);assert.equal(a.paused,true);assert.equal(store.get(miniMusicKey),'off');
  assert.equal(store.has('ergo-tcg-sound-v1'),false);
  setMiniMusicEnabled(true);assert.equal(a.paused,false);
  a.currentTime=13;document.hidden=true;syncMiniMusic();assert.equal(a.paused,true);assert.equal(a.currentTime,13);
  document.hidden=false;syncMiniMusic();assert.equal(a.paused,false);
  setMiniMusicActive(false);assert.equal(a.paused,true);assert.equal(a.currentTime,0);
  syncMiniMusic();assert.equal(a.paused,true);assert.equal(instances.length,1);
 }finally{delete globalThis.Audio;delete globalThis.document;delete globalThis.localStorage;}
});
test('original soundtrack exists and is explicitly included in offline shell with range support',async()=>{
 const sw=await readFile(new URL('../site/offline/sw.js',import.meta.url),'utf8');
 assert.ok(sw.includes(miniMusicPath));assert.match(sw,/mini-tcg-music\.js/);assert.match(sw,/Content-Range/);
 const mp3=await readFile(new URL('../site'+miniMusicPath,import.meta.url));
 assert.ok(mp3.length>100000&&mp3.length<600000);
 assert.ok(mp3.subarray(0,3).toString()==='ID3'||mp3[0]===255);
});

test('lobby music is independent of battle and never plays under other game boards',()=>{
 const storage=new Map(),instances=[],home={hidden:false};
 globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 globalThis.document={hidden:false,getElementById:id=>id==='home'?home:null};
 globalThis.Audio=class{constructor(src){this.src=src;this.paused=true;this.currentTime=0;instances.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
 try{
  setMiniMusicLobby(true);const l=instances.find(x=>x.src===miniLobbyMusicPath);
  assert.ok(l?.loop);assert.equal(l.paused,false);
  home.hidden=true;syncMiniMusic();assert.equal(l.paused,true);
  setMiniMusicActive(true);assert.equal(l.paused,true);
  setMiniMusicActive(false);assert.equal(l.paused,true);
  home.hidden=false;syncMiniMusic();assert.equal(l.paused,false);
  setMiniMusicEnabled(false);assert.equal(l.paused,true);
  setMiniMusicEnabled(true);assert.equal(l.paused,false);
  setMiniMusicLobby(false);assert.equal(l.paused,true);
 }finally{delete globalThis.Audio;delete globalThis.document;delete globalThis.localStorage;}
});
test('decode smoothing meets at one sample without modifying music away from the join',()=>{
 const data=Float32Array.from({length:2000},(_,i)=>i===0?.2:i===1999?-.1:Math.sin(i/8)*.15),before=data.slice();
 const buffer={sampleRate:48000,length:data.length,numberOfChannels:1,getChannelData:()=>data};
 assert.equal(smoothMiniLoop(buffer),buffer);assert.ok(Math.abs(data[0]-data.at(-1))<1e-7);
 assert.equal(data[500],before[500]);assert.equal(data[1500],before[1500]);
 assert.equal(data[239],before[239]);
});
test('Web Audio loops both decoded tracks with a single active source and pauses on hide',async()=>{
 const {setMiniMusicLobby,setMiniMusicActive,setMiniMusicEnabled,syncMiniMusic}=await import('../site/src/mini-tcg-music.js?web-audio-fixture');
 const sources=[],requested=[],home={hidden:false};
 const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 globalThis.document={hidden:false,getElementById:()=>home};
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async path=>{requested.push(path);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(2)};};
 globalThis.AudioContext=class {
  constructor(){this.state='running';this.currentTime=0;this.destination={};}
  decodeAudioData(){const data=new Float32Array(1000);return Promise.resolve({numberOfChannels:1,length:1000,sampleRate:1000,duration:1,getChannelData:()=>data});}
  createGain(){return {gain:{value:.4,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}},connect(){},disconnect(){}};}
  createBufferSource(){const source={connect(){},start(now,offset){this.offset=offset;},stop(){this.stopped=true;},disconnect(){}};sources.push(source);return source;}
 };
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  setMiniMusicLobby(true);await flush();assert.equal(sources.length,1);assert.equal(sources[0].loop,true);assert.equal(sources[0].loopEnd,1);assert.equal(requested[0],miniLobbyMusicPath);
  syncMiniMusic();await flush();assert.equal(sources.length,1);
  setMiniMusicActive(true);await flush();assert.equal(sources.length,2);assert.ok(sources[0].stopped);assert.equal(requested[1],miniMusicPath);
  document.hidden=true;syncMiniMusic();assert.ok(sources[1].stopped);
  document.hidden=false;syncMiniMusic();await flush();assert.equal(sources.length,3);
  setMiniMusicActive(false);await flush();assert.equal(sources.length,4);assert.ok(sources[2].stopped);
  setMiniMusicEnabled(false);assert.ok(sources[3].stopped);
  assert.equal(requested.length,2);
 }finally{delete globalThis.AudioContext;delete globalThis.localStorage;delete globalThis.document;globalThis.fetch=oldFetch;}
});
test('both tracks, lobby control and range responses are available offline',async()=>{
 const sw=await readFile(new URL('../site/offline/sw.js',import.meta.url),'utf8');
 const menu=await readFile(new URL('../site/src/menu.js',import.meta.url),'utf8');
 const offline=await readFile(new URL('../site/offline/index.html',import.meta.url),'utf8');
 for(const path of [miniMusicPath,miniLobbyMusicPath]){
  assert.ok(sw.includes(path));
  const file=await readFile(new URL('../site'+path,import.meta.url));
  assert.ok(file.length>100000&&file.length<700000);
  assert.ok(file.subarray(0,3).toString()==='ID3'||file[0]===255);
 }
 assert.match(menu,/data-lobby-music-toggle/);assert.match(offline,/id="offlineMusic"/);
});
