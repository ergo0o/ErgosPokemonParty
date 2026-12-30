import test from 'node:test';
import assert from 'node:assert/strict';
import {miniButtonCue} from '../site/src/mini-tcg-sound.js';
import {miniMusicKey,miniMusicPath,miniMusicEnabled,setMiniMusicEnabled,setMiniMusicActive,syncMiniMusic} from '../site/src/mini-tcg-music.js';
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
