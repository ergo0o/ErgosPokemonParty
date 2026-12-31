import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const site=fileURLToPath(new URL('../../site/',import.meta.url));
test('real mobile browser decodes both gapless music buffers and switches scenes without duplicate sources',{timeout:35000},async t=>{
 const html=`<main id="home"><button id="start">Lobby</button></main><button id="battle">Battle</button><button id="return">Lobby</button><button id="mute">Mute</button>
 <script type="module">
 import * as m from '/src/mini-tcg-music.js';
 window.musicEvents=[];const make=AudioContext.prototype.createBufferSource;
 AudioContext.prototype.createBufferSource=function(){
  const source=make.call(this),start=source.start.bind(source),stop=source.stop.bind(source),row={stopped:false}; 
  source.start=(...args)=>{Object.assign(row,{duration:source.buffer.duration,loop:source.loop,end:source.loopEnd,edge:Math.abs(source.buffer.getChannelData(0)[0]-source.buffer.getChannelData(0).at(-1))});musicEvents.push(row);return start(...args);};
  source.stop=(...args)=>{row.stopped=true;return stop(...args);};return source;
 };
 document.querySelector('#start').onclick=()=>m.setMiniMusicLobby(true);
 document.querySelector('#battle').onclick=()=>{document.querySelector('#home').hidden=true;m.setMiniMusicActive(true);};
 document.querySelector('#return').onclick=()=>{m.setMiniMusicActive(false);document.querySelector('#home').hidden=false;};
 document.querySelector('#mute').onclick=()=>m.setMiniMusicEnabled(false);
 </script>`;
 const server=createServer(async(req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  if(p==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(html);}
  if(!['/src/mini-tcg-music.js','/public/audio/pixel-duel.mp3','/public/audio/pixel-lounge.mp3'].includes(p)){res.writeHead(404);return res.end();}
  try{res.writeHead(200,{'Content-Type':p.endsWith('.mp3')?'audio/mpeg':'text/javascript'});res.end(await readFile(resolve(site,'.'+p)));}catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const page=await context.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('#start').tap();await page.waitForFunction(()=>musicEvents.length===1);
 let events=await page.evaluate(()=>musicEvents);assert.ok(events[0].loop&&events[0].duration>42&&events[0].duration<43);assert.ok(events[0].edge<1e-6);
 await page.locator('#battle').tap();await page.waitForFunction(()=>musicEvents.length===2);
 events=await page.evaluate(()=>musicEvents);assert.ok(events[0].stopped);assert.ok(events[1].loop&&Math.abs(events[1].duration-24)<.05);assert.equal(events[1].end,events[1].duration);assert.ok(events[1].edge<1e-6);
 await page.locator('#return').tap();await page.waitForFunction(()=>musicEvents.length===3);
 events=await page.evaluate(()=>musicEvents);assert.ok(events[1].stopped);assert.equal(events[2].duration,events[0].duration);
 await page.locator('#mute').tap();await page.waitForFunction(()=>musicEvents[2].stopped);
 assert.equal(await page.evaluate(()=>musicEvents.length),3);
});
